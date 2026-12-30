<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use App\Support\Tenant;
use Tests\Concerns\GivesMpesaAccount;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SalonTest extends TestCase
{
    use GivesMpesaAccount;
    use RefreshDatabase;

    private function shop(string $role = 'owner'): array
    {
        $b = Business::create([
            'name' => 'Salon', 'slug' => 'salon-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);
        Sanctum::actingAs($u);

        return ['X-Business-ID' => $b->id];
    }

    private function setUpSalon(array $h): array
    {
        $service = $this->postJson('/api/v1/salon/services', ['name' => 'Braids', 'duration_minutes' => 90, 'price' => 1500], $h)
            ->assertCreated()->json('data.id');
        $stylist = $this->postJson('/api/v1/salon/stylists', ['name' => 'Amina'], $h)->assertCreated()->json('data.id');

        return [$service, $stylist];
    }

    private function book(array $h, int $service, int $stylist, string $time, string $date = '2027-03-01')
    {
        return $this->postJson('/api/v1/appointments', [
            'service_id' => $service, 'stylist_id' => $stylist, 'customer_name' => 'Wanjiru',
            'date' => $date, 'time' => $time,
        ], $h);
    }

    public function test_a_stylist_cannot_be_double_booked(): void
    {
        $h = $this->shop();
        [$service, $amina] = $this->setUpSalon($h);
        $brian = $this->postJson('/api/v1/salon/stylists', ['name' => 'Brian'], $h)->json('data.id');

        $first = $this->book($h, $service, $amina, '10:00')->assertCreated()
            ->assertJsonPath('data.end_time', '11:30')->json('data.id');
        $this->book($h, $service, $amina, '11:00')->assertStatus(422);
        $this->book($h, $service, $amina, '09:00')->assertStatus(422);
        $this->book($h, $service, $brian, '10:00')->assertCreated();    // another stylist is free
        $this->book($h, $service, $amina, '11:30')->assertCreated();    // back to back is fine
        $this->book($h, $service, $amina, '10:00', '2027-03-02')->assertCreated();

        $this->putJson("/api/v1/appointments/$first/status", ['status' => 'cancelled'], $h)->assertOk();
        $this->putJson("/api/v1/appointments/$first/status", ['status' => 'completed'], $h)->assertStatus(422);
        $this->book($h, $service, $amina, '10:00')->assertCreated();
    }

    public function test_the_day_list_uses_the_shop_time_zone(): void
    {
        $h = $this->shop();
        [$service, $stylist] = $this->setUpSalon($h);
        // 01:00 in Nairobi is the previous day in UTC.
        $this->book($h, $service, $stylist, '01:00')->assertCreated();

        $this->getJson('/api/v1/appointments?date=2027-03-01', $h)->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.start_time', '01:00');
        $this->getJson('/api/v1/appointments?date=2027-02-28', $h)->assertJsonCount(0, 'data');
    }

    public function test_past_bookings_keep_their_price_and_names_when_items_change(): void
    {
        $h = $this->shop();
        [$service, $stylist] = $this->setUpSalon($h);
        $id = $this->book($h, $service, $stylist, '10:00')->json('data.id');

        $this->deleteJson("/api/v1/salon/stylists/$stylist", [], $h)->assertStatus(422);
        $this->putJson("/api/v1/salon/services/$service", ['name' => 'Braids', 'duration_minutes' => 90, 'price' => 2000], $h)->assertOk();
        $this->putJson("/api/v1/appointments/$id/status", ['status' => 'completed'], $h)->assertOk();
        $this->deleteJson("/api/v1/salon/stylists/$stylist", [], $h)->assertNoContent();

        $this->getJson('/api/v1/appointments?date=2027-03-01', $h)
            ->assertJsonPath('data.0.price', '1500.00')->assertJsonPath('data.0.stylist', 'Amina');
        $this->getJson('/api/v1/salon', $h)->assertJsonCount(0, 'data.stylists');
        $this->book($h, $service, $stylist, '14:00')->assertStatus(422);
    }

    public function test_shops_are_isolated_and_cashiers_cannot_change_services(): void
    {
        $mine = $this->shop();
        [$service, $stylist] = $this->setUpSalon($mine);
        $id = $this->book($mine, $service, $stylist, '10:00')->json('data.id');

        $theirs = $this->shop();
        $this->book($theirs, $service, $stylist, '15:00')->assertStatus(422);
        $this->getJson('/api/v1/appointments?date=2027-03-01', $theirs)->assertJsonCount(0, 'data');
        $this->putJson("/api/v1/appointments/$id/status", ['status' => 'cancelled'], $theirs)->assertNotFound();

        $cashier = $this->shop('cashier');
        $this->postJson('/api/v1/salon/services', ['name' => 'Cut', 'duration_minutes' => 30, 'price' => 300], $cashier)->assertForbidden();
        $this->getJson('/api/v1/salon', $cashier)->assertOk();
    }

    public function test_cash_for_an_appointment_becomes_one_sale_in_the_reports(): void
    {
        $h = $this->shop();
        [$service, $stylist] = $this->setUpSalon($h);
        $today = now('Africa/Nairobi')->toDateString();
        $id = $this->book($h, $service, $stylist, '10:00', $today)->json('data.id');

        $this->postJson("/api/v1/appointments/$id/bill", ['method' => 'cash'], $h)->assertOk()
            ->assertJsonPath('data.payment_status', 'paid');
        $this->postJson("/api/v1/appointments/$id/bill", ['method' => 'cash'], $h)->assertStatus(422);

        $this->getJson("/api/v1/appointments?date=$today", $h)
            ->assertJsonPath('data.0.status', 'completed')->assertJsonPath('data.0.payment_status', 'paid');
        $this->getJson('/api/v1/reports/summary', $h)->assertJsonPath('data.month_sales', '1500.00')
            ->assertJsonPath('data.month_gross_profit', '1500.00');
        $this->getJson("/api/v1/reports/analysis?from=$today&to=$today", $h)
            ->assertJsonPath('data.products.0.name', 'Braids')->assertJsonPath('data.products.0.quantity', 1);
    }

    public function test_mpesa_for_an_appointment_closes_the_order_and_a_cancelled_order_can_be_billed_again(): void
    {
        $h = $this->shop();
        [$service, $stylist] = $this->setUpSalon($h);
        Tenant::set((int) $h['X-Business-ID']);
        $this->mpesaAccount();
        Tenant::forget();
        config(['mpesa.key' => 'test', 'mpesa.secret' => 'test', 'mpesa.env' => 'sandbox', 'mpesa.callback_secret' => 's3cret', 'mpesa.callback_url' => 'https://example.test']);
        Http::fake([
            '*oauth*' => Http::response(['access_token' => 't']),
            '*processrequest' => Http::response(['ResponseCode' => '0', 'CheckoutRequestID' => 'ws_1']),
            '*query' => Http::response(['ResultCode' => '0', 'ResultDesc' => 'ok']),
        ]);
        $id = $this->book($h, $service, $stylist, '10:00')->json('data.id');

        $first = $this->postJson("/api/v1/appointments/$id/bill", [], $h)->assertOk()->json('data.order_id');
        $this->postJson("/api/v1/appointments/$id/bill", [], $h)->assertJsonPath('data.order_id', $first);
        $this->postJson("/api/v1/orders/$first/cancel", [], $h)->assertOk();
        $order = $this->postJson("/api/v1/appointments/$id/bill", [], $h)->assertOk()->json('data.order_id');
        $this->assertNotSame($first, $order);

        $payment = $this->postJson("/api/v1/orders/$order/pay", ['phone' => '0712345678'], $h)->assertStatus(202)->json('data.id');
        $this->postJson("/api/v1/appointments/$id/bill", ['method' => 'cash'], $h)->assertStatus(422);
        $this->postJson("/api/v1/payments/$payment/verify", [], $h)->assertOk();
        $this->getJson("/api/v1/orders/$order", $h)->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.payment_status', 'paid');
    }

    public function test_a_cancelled_appointment_cannot_be_charged(): void
    {
        $h = $this->shop();
        [$service, $stylist] = $this->setUpSalon($h);
        $id = $this->book($h, $service, $stylist, '10:00')->json('data.id');
        $this->putJson("/api/v1/appointments/$id/status", ['status' => 'cancelled'], $h)->assertOk();

        $this->postJson("/api/v1/appointments/$id/bill", ['method' => 'cash'], $h)->assertStatus(422);
    }
}
