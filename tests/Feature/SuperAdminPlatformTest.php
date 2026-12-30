<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SuperAdminPlatformTest extends TestCase
{
    use RefreshDatabase;

    public function test_platform_pages_are_for_the_super_admin_only(): void
    {
        $business = Business::create(['name' => 'Acme', 'slug' => 'acme', 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
        $owner = User::factory()->create();
        $owner->businesses()->attach($business, ['role' => 'owner']);
        $plan = SubscriptionPlan::where('code', 'starter')->firstOrFail();
        $urls = ['insights', "businesses/{$business->id}", 'payments', 'plans', 'industries', 'users', 'transactions', 'settings'];

        Sanctum::actingAs($owner);
        foreach ($urls as $url) {
            $this->getJson("/api/v1/superadmin/$url")->assertForbidden();
        }
        $this->putJson("/api/v1/superadmin/plans/{$plan->id}", ['name' => 'x', 'price' => 1])->assertForbidden();

        $admin = User::factory()->create();
        $admin->forceFill(['is_super_admin' => true])->save();
        Sanctum::actingAs($admin);
        foreach ($urls as $url) {
            $this->getJson("/api/v1/superadmin/$url")->assertOk();
        }
        $this->getJson('/api/v1/superadmin/insights')->assertJsonPath('data.on_trial', 1);
        $this->getJson('/api/v1/superadmin/businesses?search=zzz')->assertJsonPath('total', 0);
        $this->putJson("/api/v1/superadmin/plans/{$plan->id}", ['name' => 'Starter', 'price' => 1200])
            ->assertOk()->assertJsonPath('data.price', '1200.00');
    }
}
