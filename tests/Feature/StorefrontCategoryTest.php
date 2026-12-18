<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Category;
use App\Models\Product;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StorefrontCategoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_shoppers_can_filter_by_category_and_only_see_their_own_stores_categories(): void
    {
        $a = Business::create(['name' => 'A', 'slug' => 'a', 'country_code' => 'KE', 'currency_code' => 'KES']);
        $b = Business::create(['name' => 'B', 'slug' => 'b', 'country_code' => 'KE', 'currency_code' => 'KES']);
        Tenant::set($a->id);
        $shoes = Category::create(['name' => 'Shoes']);
        Category::create(['name' => 'Empty']);
        Product::create(['name' => 'Boot', 'sku' => 'B1', 'cost_price' => 5, 'selling_price' => 9, 'category_id' => $shoes->id]);
        Product::create(['name' => 'Hat', 'sku' => 'H1', 'cost_price' => 1, 'selling_price' => 3]);
        Tenant::set($b->id);
        Category::create(['name' => 'Other shop']);
        Tenant::forget();

        $this->getJson('/api/v1/stores/a/categories')->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonPath('data.0.name', 'Empty')->assertJsonPath('data.0.products_count', 0)
            ->assertJsonPath('data.1.name', 'Shoes')->assertJsonPath('data.1.products_count', 1);
        $this->getJson("/api/v1/stores/a/products?category={$shoes->id}")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Boot');
        $this->getJson('/api/v1/stores/a/products?sort=price_desc')->assertOk()->assertJsonPath('data.0.name', 'Boot');
    }
}
