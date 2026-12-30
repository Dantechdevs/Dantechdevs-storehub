<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Location;
use App\Models\Product;
use App\Models\User;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\GivesMpesaAccount;
use Tests\TestCase;

class RestaurantTest extends TestCase
{
    use GivesMpesaAccount;
    use RefreshDatabase;

    private int $location;
    private int $product;

    private function shop(string $role = 'owner'): array
    {
        $b = Business::create([
            'name' => 'Cafe', 'slug' => 'cafe-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);

        Tenant::set($b->id);
        $this->location = Location::create(['name' => 'Main'])->id;
        $this->product = Product::create(['name' => 'Pilau', 'sku' => 'P1', 'selling_price' => 300])->id;
        app(StockService::class)->move($this->location, $this->product, 20, 'receipt', $u->id);
        Tenant::forget();
        Sanctum::actingAs($u);

        return ['X-Business-ID' => $b->id];
    }

    private function order(array $h, int $table, string $key)
    {
        return $this->postJson('/api/v1/orders', [
            'location_id' => $this->location, 'table_id' => $table, 'kitchen_note' => 'No chilli',
            'items' => [['product_id' => $this->product, 'quantity' => 2]],
        ], $h + ['Idempotency-Key' => $key]);
    }

    public function test_table_order_goes_to_the_kitchen_and_moves_one_step_at_a_time(): void
    {
        $h = $this->shop();
        $table = $this->postJson('/api/v1/tables', ['name' => 'T1', 'seats' => 4], $h)->assertCreated()->json('data.id');
        $this->postJson('/api/v1/tables', ['name' => 'T1', 'seats' => 2], $h)->assertStatus(422);

        $id = $this->order($h, $table, 'k1')->assertCreated()->assertJsonPath('data.kitchen_status', 'new')->json('data.id');
        $this->order($h, $table, 'k1')->assertOk();   // same key: no second ticket

        $this->getJson('/api/v1/kitchen', $h)->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.table', 'T1')->assertJsonPath('data.0.kitchen_note', 'No chilli')
            ->assertJsonPath('data.0.items.0.quantity', 2);
        $tables = $this->getJson('/api/v1/tables', $h)->assertOk();
        $tables->assertJsonPath('data.0.occupied', true)->assertJsonPath('data.0.amount_due', '600.00');

        $this->getJson('/api/v1/tables', $h)->assertJsonPath('data.0.orders.0.pending_payment_id', null);
        $this->putJson("/api/v1/orders/$id/kitchen", ['status' => 'ready'], $h)->assertStatus(422);   // cannot skip
        $this->putJson("/api/v1/orders/$id/kitchen", ['status' => 'preparing'], $h)->assertOk();
        $this->putJson("/api/v1/orders/$id/kitchen", ['status' => 'preparing'], $h)->assertStatus(422);  // cannot repeat
        $this->putJson("/api/v1/orders/$id/kitchen", ['status' => 'ready'], $h)->assertOk();
        $this->putJson("/api/v1/orders/$id/kitchen", ['status' => 'served'], $h)->assertOk();
        $this->getJson('/api/v1/kitchen', $h)->assertJsonCount(0, 'data');

        // Served food is still unpaid, so the table stays taken until the order is closed.
        $this->getJson('/api/v1/tables', $h)->assertJsonPath('data.0.occupied', true);
        $this->postJson("/api/v1/orders/$id/pay-cash", [], $h)->assertOk();
        $this->postJson("/api/v1/orders/$id/complete", [], $h)->assertOk();
        $this->getJson('/api/v1/tables', $h)->assertJsonPath('data.0.occupied', false);
    }

    public function test_cancelled_orders_leave_the_kitchen_and_a_busy_table_cannot_be_deleted(): void
    {
        $h = $this->shop();
        $table = $this->postJson('/api/v1/tables', ['name' => 'T1', 'seats' => 4], $h)->json('data.id');
        $id = $this->order($h, $table, 'k1')->json('data.id');

        $this->deleteJson("/api/v1/tables/$table", [], $h)->assertStatus(422);
        $this->postJson("/api/v1/orders/$id/cancel", [], $h)->assertOk();
        $this->getJson('/api/v1/kitchen', $h)->assertJsonCount(0, 'data');
        $this->putJson("/api/v1/orders/$id/kitchen", ['status' => 'preparing'], $h)->assertStatus(422);
        $this->deleteJson("/api/v1/tables/$table", [], $h)->assertNoContent();
    }

    public function test_ordinary_sales_are_not_kitchen_orders_and_other_shops_tables_are_refused(): void
    {
        $mine = $this->shop();
        $this->postJson('/api/v1/orders', [
            'location_id' => $this->location, 'items' => [['product_id' => $this->product, 'quantity' => 1]],
        ], $mine + ['Idempotency-Key' => 'a'])->assertCreated()->assertJsonPath('data.kitchen_status', null);
        $this->getJson('/api/v1/kitchen', $mine)->assertJsonCount(0, 'data');

        $table = $this->postJson('/api/v1/tables', ['name' => 'Mine', 'seats' => 2], $mine)->json('data.id');

        // Another shop's user tries to seat an order at this shop's table.
        $theirs = $this->shop();
        $this->order($theirs, $table, 'b')->assertStatus(422);
        $this->getJson('/api/v1/tables', $theirs)->assertJsonCount(0, 'data');
    }

    public function test_cashiers_work_the_kitchen_but_cannot_change_tables(): void
    {
        $h = $this->shop('cashier');
        $this->postJson('/api/v1/tables', ['name' => 'T1', 'seats' => 4], $h)->assertForbidden();
        $this->getJson('/api/v1/tables', $h)->assertOk();
        $this->getJson('/api/v1/kitchen', $h)->assertOk();
    }

    public function test_a_table_order_waiting_for_mpesa_reports_its_pending_payment(): void
    {
        $h = $this->shop();
        Tenant::set((int) $h['X-Business-ID']);
        $this->mpesaAccount();
        Tenant::forget();
        config(['mpesa.key' => 'test', 'mpesa.secret' => 'test', 'mpesa.env' => 'sandbox', 'mpesa.callback_secret' => 's3cret', 'mpesa.callback_url' => 'https://example.test']);
        Http::fake([
            '*oauth*' => Http::response(['access_token' => 't']),
            '*processrequest' => Http::response(['ResponseCode' => '0', 'CheckoutRequestID' => 'ws_1']),
            '*query' => Http::response(['ResultCode' => '0', 'ResultDesc' => 'ok']),
        ]);
        $table = $this->postJson('/api/v1/tables', ['name' => 'T1', 'seats' => 4], $h)->json('data.id');
        $id = $this->order($h, $table, 'k1')->json('data.id');

        $payment = $this->postJson("/api/v1/orders/$id/pay", ['phone' => '0712345678'], $h)->assertStatus(202)->json('data.id');
        $this->getJson('/api/v1/tables', $h)->assertJsonPath('data.0.orders.0.pending_payment_id', $payment);

        $this->postJson("/api/v1/payments/$payment/verify", [], $h)->assertOk();
        $this->getJson('/api/v1/tables', $h)->assertJsonPath('data.0.orders.0.pending_payment_id', null)
            ->assertJsonPath('data.0.orders.0.payment_status', 'paid')->assertJsonPath('data.0.amount_due', '0.00');
    }
}
