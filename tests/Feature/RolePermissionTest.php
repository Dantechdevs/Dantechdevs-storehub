<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RolePermissionTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    protected function setUp(): void
    {
        parent::setUp();
        $this->business = Business::create([
            'name' => 'Roles', 'slug' => 'roles', 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
    }

    private function as(string $role): static
    {
        $user = User::factory()->create();
        $this->business->users()->attach($user->id, ['role' => $role]);
        Sanctum::actingAs($user);

        return $this->withHeader('X-Business-ID', (string) $this->business->id);
    }

    public function test_each_role_reaches_only_its_own_areas(): void
    {
        // role => [orders, reports, team, create category]
        $expected = [
            'owner' => [200, 200, 200, 201],
            'manager' => [200, 200, 200, 201],
            'store_manager' => [200, 200, 403, 201],
            'cashier' => [200, 403, 403, 403],
            'sales_attendant' => [200, 403, 403, 403],
            'accountant' => [200, 200, 403, 403],
            'inventory_officer' => [403, 403, 403, 201],
            'unknown' => [403, 403, 403, 403],
        ];

        foreach ($expected as $role => [$orders, $reports, $team, $category]) {
            $this->assertSame($orders, $this->as($role)->getJson('/api/v1/orders')->status(), "$role orders");
            $this->assertSame($reports, $this->as($role)->getJson('/api/v1/reports/summary')->status(), "$role reports");
            $this->assertSame($team, $this->as($role)->getJson('/api/v1/team')->status(), "$role team");
            $this->assertSame($category, $this->as($role)->postJson('/api/v1/categories', ['name' => "c-$role"])->status(), "$role category");
        }
    }

    public function test_sales_staff_can_request_payment_and_cannot_see_costs(): void
    {
        Tenant::set($this->business->id);
        Product::create(['name' => 'Tea', 'sku' => 'T1', 'selling_price' => 100, 'cost_price' => 60]);
        Tenant::forget();

        // 422 (no phone) rather than 403 shows the role is let through.
        $this->as('sales_attendant')->postJson('/api/v1/orders/1/pay', [])->assertStatus(422);
        $this->as('sales_attendant')->getJson('/api/v1/products')->assertOk()->assertJsonMissingPath('data.0.cost_price');
        $this->as('owner')->getJson('/api/v1/products')->assertOk()->assertJsonPath('data.0.cost_price', '60.00');
    }

    public function test_my_store_reports_the_persons_permissions(): void
    {
        $this->as('accountant')->getJson('/api/v1/my-store')->assertOk()
            ->assertJsonPath('data.role', 'accountant')
            ->assertJsonFragment(['reports.view']);
    }
}
