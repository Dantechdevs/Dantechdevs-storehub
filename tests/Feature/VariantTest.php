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

class VariantTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $role = 'owner'): array
    {
        $b = Business::create([
            'name' => 'Shop', 'slug' => 'shop-'.uniqid(), 'country_code' => 'KE', 'currency_code' => 'KES',
            'status' => 'active', 'trial_ends_at' => now()->addDays(14),
        ]);
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);
        Sanctum::actingAs($u);
        Tenant::set($b->id);
        $location = Location::create(['name' => 'Main'])->id;
        $product = Product::create(['name' => 'Tee', 'sku' => 'TEE', 'selling_price' => 500])->id;
        Tenant::forget();

        return [['X-Business-ID' => $b->id], $product, $location, $b];
    }

    public function test_variants_are_products_with_their_own_stock_and_show_as_one_in_the_shop(): void
    {
        [$h, $id, $location, $b] = $this->shop();
        $this->postJson("/api/v1/products/$id/variants", ['sizes' => ['S', 'M'], 'colours' => ['Black', 'Red']], $h)
            ->assertCreated()->assertJsonPath('data.added', 4);
        $this->postJson("/api/v1/products/$id/variants", ['sizes' => ['s'], 'colours' => ['black']], $h)->assertStatus(422);

        $all = collect($this->getJson('/api/v1/products?per_page=100', $h)->json('data'))->keyBy('sku');
        $this->assertSame('Tee - S / Black', $all['TEE']['name']);
        $this->assertSame('Tee - M / Red', $all['TEE-M-RED']['name']);
        $red = $all['TEE-M-RED']['id'];
        $this->postJson('/api/v1/inventory/receive', ['location_id' => $location, 'product_id' => $red, 'quantity' => 3], $h)->assertOk();

        $this->getJson("/api/v1/stores/{$b->slug}/products?search=M / Red")->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Tee')->assertJsonPath('data.0.in_stock', true)
            ->assertJsonCount(4, 'data.0.variants');

        $this->deleteJson("/api/v1/products/$id", [], $h)->assertStatus(409);
    }

    public function test_renaming_and_pricing_apply_to_the_family(): void
    {
        [$h, $id] = $this->shop();
        $this->postJson("/api/v1/products/$id/variants", ['sizes' => ['S', 'M']], $h)->assertCreated();
        $this->putJson("/api/v1/products/$id", ['name' => 'Polo - S', 'selling_price' => 800, 'apply_price_to_all' => true], $h)->assertOk();

        $all = collect($this->getJson('/api/v1/products', $h)->json('data'));
        $this->assertEqualsCanonicalizing(['Polo - S', 'Polo - M'], $all->pluck('name')->all());
        $this->assertSame(['800.00'], $all->pluck('selling_price')->unique()->values()->all());
    }

    public function test_only_catalog_staff_of_the_same_shop_can_add_variants(): void
    {
        [, $id] = $this->shop();
        [$other] = $this->shop();
        $this->postJson("/api/v1/products/$id/variants", ['sizes' => ['S']], $other)->assertNotFound();
        [$cashier, $mine] = $this->shop('cashier');
        $this->postJson("/api/v1/products/$mine/variants", ['sizes' => ['S']], $cashier)->assertForbidden();
    }
}
