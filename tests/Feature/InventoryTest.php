<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Location;
use App\Models\Product;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InventoryTest extends TestCase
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
        Tenant::forget();

        return [$user, ['X-Business-ID' => $business->id], ['location_id' => $location->id, 'product_id' => $product->id]];
    }

    public function test_stock_cannot_go_below_zero(): void
    {
        [$user, $h, $ids] = $this->shop('a');
        Sanctum::actingAs($user);

        $id = $this->postJson('/api/v1/inventory/receive', $ids + ['quantity' => 10], $h)->assertOk()->json('data.id');
        $this->postJson('/api/v1/inventory/adjust', $ids + ['quantity' => -3, 'note' => 'damaged'], $h)
            ->assertOk()->assertJsonPath('data.quantity', 7);
        $this->postJson('/api/v1/inventory/adjust', $ids + ['quantity' => -8, 'note' => 'too many'], $h)
            ->assertStatus(422);

        $this->getJson("/api/v1/inventory/$id/movements", $h)->assertJsonCount(2, 'data');
        $this->getJson('/api/v1/inventory?low_stock=1', $h)->assertJsonCount(0, 'data');
        $this->putJson("/api/v1/inventory/$id/reorder-level", ['reorder_level' => 7], $h)->assertOk();
        $this->getJson('/api/v1/inventory?low_stock=1', $h)->assertJsonCount(1, 'data');
        $this->deleteJson('/api/v1/products/'.$ids['product_id'], [], $h)->assertStatus(409);
    }

    public function test_stock_is_isolated_between_businesses(): void
    {
        [$alice, $a] = $this->shop('a');
        [$bob, $b, $bIds] = $this->shop('b');

        Sanctum::actingAs($bob);
        $id = $this->postJson('/api/v1/inventory/receive', $bIds + ['quantity' => 5], $b)->json('data.id');

        Sanctum::actingAs($alice);
        $this->postJson('/api/v1/inventory/receive', $bIds + ['quantity' => 1], $a)->assertStatus(422);
        $this->getJson("/api/v1/inventory/$id/movements", $a)->assertNotFound();
        $this->getJson('/api/v1/inventory', $a)->assertJsonCount(0, 'data');
    }
}
