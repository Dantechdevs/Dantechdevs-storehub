<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Inventory;
use App\Models\Location;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $slug): array
    {
        $user = User::factory()->create();
        $business = Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE', 'currency_code' => 'KES']);
        $user->businesses()->attach($business, ['role' => 'owner']);

        Tenant::set($business->id);
        $location = Location::create(['name' => 'Main']);
        $product = Product::create(['name' => 'Sugar', 'sku' => 'S1', 'selling_price' => 180]);
        app(StockService::class)->move($location->id, $product->id, 10, 'receipt', $user->id);
        Tenant::forget();

        $body = ['location_id' => $location->id, 'items' => [['product_id' => $product->id, 'quantity' => 3]]];

        return [$user, $business, $body];
    }

    private function stockOf(Business $business): int
    {
        Tenant::set($business->id);
        $quantity = Inventory::first()->quantity;
        Tenant::forget();

        return $quantity;
    }

    public function test_order_takes_stock_once_and_cancel_returns_it(): void
    {
        [$user, $business, $body] = $this->shop('a');
        Sanctum::actingAs($user);
        $h = ['X-Business-ID' => $business->id, 'Idempotency-Key' => 'abc'];

        $id = $this->postJson('/api/v1/orders', $body, $h)->assertCreated()
            ->assertJsonPath('data.total', '540.00')->json('data.id');
        $this->postJson('/api/v1/orders', $body, $h)->assertOk()->assertJsonPath('data.id', $id);
        $this->assertSame(7, $this->stockOf($business));

        $this->postJson("/api/v1/orders/$id/cancel", [], $h)->assertOk();
        $this->postJson("/api/v1/orders/$id/cancel", [], $h)->assertStatus(422);
        $this->assertSame(10, $this->stockOf($business));
    }

    public function test_failed_and_foreign_orders_change_nothing(): void
    {
        [$user, $business, $body] = $this->shop('a');
        [, , $other] = $this->shop('b');
        Sanctum::actingAs($user);
        $h = ['X-Business-ID' => $business->id, 'Idempotency-Key' => 'k1'];

        $this->postJson('/api/v1/orders', $other, $h)->assertStatus(422);
        $body['items'][0]['quantity'] = 11;
        $this->postJson('/api/v1/orders', $body, $h)->assertStatus(422);

        $this->assertSame(10, $this->stockOf($business));
        Tenant::set($business->id);
        $this->assertSame(0, Order::count());
        Tenant::forget();
    }
}
