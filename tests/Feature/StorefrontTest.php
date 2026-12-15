<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Product;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StorefrontTest extends TestCase
{
    use RefreshDatabase;

    public function test_storefront_is_public_hides_costs_and_other_businesses(): void
    {
        $a = Business::create(['name' => 'A', 'slug' => 'a', 'country_code' => 'KE', 'currency_code' => 'KES']);
        $b = Business::create(['name' => 'B', 'slug' => 'b', 'country_code' => 'KE', 'currency_code' => 'KES']);
        foreach ([$a, $b] as $biz) {
            Tenant::set($biz->id);
            Product::create(['name' => "Item {$biz->slug}", 'sku' => 'S1', 'cost_price' => 5, 'selling_price' => 9]);
            Tenant::forget();
        }

        $res = $this->getJson('/api/v1/stores/a/products')->assertOk();
        $res->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Item a')->assertJsonMissing(['cost_price' => '5.00']);

        $b->forceFill(['status' => 'suspended'])->save();
        $this->getJson('/api/v1/stores/b')->assertNotFound();
        $this->getJson('/api/v1/stores/nope')->assertNotFound();
    }
}
