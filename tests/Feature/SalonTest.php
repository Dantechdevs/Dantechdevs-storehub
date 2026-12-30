<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SalonTest extends TestCase
{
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
}
