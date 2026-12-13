<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TenantIsolationTest extends TestCase
{
    use RefreshDatabase;

    private function owner(string $slug): array
    {
        $user = User::factory()->create();
        $business = Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE', 'currency_code' => 'KES']);
        $user->businesses()->attach($business, ['role' => 'owner']);

        return [$user, $business];
    }

    public function test_one_business_cannot_reach_another(): void
    {
        [$alice, $a] = $this->owner('a');
        [, $b] = $this->owner('b');

        Tenant::set($b->id);
        $secret = Product::create(['name' => 'B item', 'sku' => 'B1', 'selling_price' => 10]);
        Tenant::forget();

        Sanctum::actingAs($alice);
        $mine = ['X-Business-ID' => $a->id];

        $this->getJson('/api/v1/products', $mine)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/v1/products/{$secret->id}", $mine)->assertNotFound();
        $this->deleteJson("/api/v1/products/{$secret->id}", [], $mine)->assertNotFound();
        $this->getJson('/api/v1/products', ['X-Business-ID' => $b->id])->assertForbidden();
    }

    public function test_queries_without_a_tenant_fail(): void
    {
        $this->expectException(\RuntimeException::class);
        Product::count();
    }
}
