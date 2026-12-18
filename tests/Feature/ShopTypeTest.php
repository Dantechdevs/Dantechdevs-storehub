<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Category;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ShopTypeTest extends TestCase
{
    use RefreshDatabase;

    private function login(string $role, Business $b): static
    {
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);
        Sanctum::actingAs($u);

        return $this->withHeader('X-Business-ID', (string) $b->id);
    }

    public function test_choosing_a_shop_type_adds_starter_categories_once(): void
    {
        $b = Business::create(['name' => 'Volts', 'slug' => 'volts', 'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
        $other = Business::create(['name' => 'Farm', 'slug' => 'farm', 'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);

        $api = $this->login('owner', $b);
        $api->postJson('/api/v1/settings/shop-type', ['type' => 'electronics'])->assertOk()->assertJsonPath('data.categories_added', 5);
        $api->postJson('/api/v1/settings/shop-type', ['type' => 'electronics'])->assertOk()->assertJsonPath('data.categories_added', 0);
        $api->postJson('/api/v1/settings/shop-type', ['type' => 'nonsense'])->assertStatus(422);

        Tenant::set($b->id);
        $this->assertSame(5, Category::count());
        Tenant::set($other->id);
        $this->assertSame(0, Category::count());
        Tenant::forget();
        $this->getJson('/api/v1/stores/volts')->assertJsonPath('data.settings.shop_type', 'electronics');
    }

    public function test_only_owner_and_manager_can_choose(): void
    {
        $b = Business::create(['name' => 'Shop', 'slug' => 'shop', 'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
        $this->login('sales_attendant', $b)->postJson('/api/v1/settings/shop-type', ['type' => 'fashion'])->assertForbidden();
    }
}
