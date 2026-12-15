<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SuperAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_super_admin_can_suspend_and_suspension_blocks_the_owner(): void
    {
        $owner = User::factory()->create();
        $business = Business::create(['name' => 'a', 'slug' => 'a', 'country_code' => 'KE', 'currency_code' => 'KES']);
        $owner->businesses()->attach($business, ['role' => 'owner']);
        $url = "/api/v1/superadmin/businesses/{$business->id}/status";

        Sanctum::actingAs($owner);
        $this->patchJson($url, ['status' => 'suspended'])->assertForbidden();

        $admin = User::factory()->create();
        $admin->forceFill(['is_super_admin' => true])->save();
        Sanctum::actingAs($admin);
        $this->patchJson($url, ['status' => 'suspended'])->assertOk();

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/products', ['X-Business-ID' => $business->id])->assertForbidden();
    }
}
