<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BusinessControlsTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_sign_ups_wait_for_approval_and_modules_are_per_business(): void
    {
        $this->postJson('/api/v1/auth/register', ['name' => 'A', 'email' => 'a@example.test', 'business_name' => 'Acme',
            'password' => 'Secret-12345', 'password_confirmation' => 'Secret-12345'])->assertCreated();
        $business = Business::firstOrFail();
        $this->assertSame('pending', $business->status);
        $this->getJson("/api/v1/stores/{$business->slug}")->assertNotFound();

        $owner = User::firstOrFail();
        $admin = User::factory()->create();
        $admin->forceFill(['is_super_admin' => true])->save();
        Sanctum::actingAs($admin);
        $base = "/api/v1/superadmin/businesses/{$business->id}";
        $this->patchJson("$base/status", ['status' => 'active'])->assertOk();
        $this->putJson("$base/industry", ['type' => 'fashion'])->assertOk();
        $this->putJson("$base/modules/reports.view", ['enabled' => false])->assertOk();
        $this->getJson($base)->assertOk()->assertJsonPath('data.industry', 'fashion');
        $this->getJson("/api/v1/stores/{$business->slug}")->assertOk();

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/reports/summary', ['X-Business-ID' => $business->id])->assertForbidden();
    }
}
