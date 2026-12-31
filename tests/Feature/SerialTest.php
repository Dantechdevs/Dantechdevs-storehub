<?php
namespace Tests\Feature;

use App\Models\{Business, Location, Product, User};
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SerialTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_unit_is_sold_by_serial_and_released_on_cancel(): void
    {
        $user = User::factory()->create();
        $business = Business::create(['name' => 'Shop', 'slug' => 'shop', 'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
        $user->businesses()->attach($business, ['role' => 'owner']);
        Tenant::set($business->id);
        $location = Location::create(['name' => 'Main']);
        $product = Product::create(['name' => 'Phone', 'sku' => 'P1', 'selling_price' => 9000]);
        app(StockService::class)->move($location->id, $product->id, 2, 'receipt', $user->id);
        Tenant::forget();
        Sanctum::actingAs($user);
        $h = ['X-Business-ID' => $business->id];

        $this->postJson('/api/v1/serials', ['product_id' => $product->id, 'warranty_months' => 12, 'serials' => ['imei1']], $h)->assertOk();
        $typo = $this->getJson('/api/v1/serials', $h)->json('data.0.id');
        $this->deleteJson("/api/v1/serials/$typo", [], $h)->assertNoContent();
        $this->getJson('/api/v1/serials', $h)->assertJsonCount(0, 'data');
        $this->postJson('/api/v1/serials', ['product_id' => $product->id, 'serials' => ['imei1']], $h)->assertOk();
        $unit = $this->getJson('/api/v1/serials', $h)->json('data.0.id');
        $body = ['location_id' => $location->id, 'items' => [['product_id' => $product->id, 'quantity' => 1]]];
        $this->postJson('/api/v1/orders', $body, $h + ['Idempotency-Key' => 'a'])->assertStatus(422);
        $body['items'][0]['serial_ids'] = [$unit];
        $order = $this->postJson('/api/v1/orders', $body, $h + ['Idempotency-Key' => 'b'])->assertCreated()->json('data.id');
        $this->getJson('/api/v1/serials/lookup?serial=IMEI1', $h)->assertOk()->assertJsonPath('data.covered', true);
        $this->deleteJson("/api/v1/serials/$unit", [], $h)->assertNotFound();   // sold units stay
        $this->postJson("/api/v1/orders/$order/cancel", [], $h)->assertOk();
        $this->getJson('/api/v1/serials', $h)->assertJsonCount(1, 'data');

        // A sale saved without a serial (online store) waits until staff pick one.
        Tenant::set($business->id);
        app(\App\Services\OrderService::class)->create(['location_id' => $location->id, 'items' => [['product_id' => $product->id, 'quantity' => 1]]], 'online', $user->id);
        Tenant::forget();
        $sale = $this->getJson('/api/v1/serials/pending', $h)->assertOk()->json('data.0');
        $this->postJson('/api/v1/serials/assign', ['type' => 'order', 'id' => $sale['id'], 'product_id' => $product->id, 'serial_ids' => [$unit]], $h)->assertOk();
        $this->getJson('/api/v1/serials/pending', $h)->assertJsonCount(0, 'data');
    }
}
