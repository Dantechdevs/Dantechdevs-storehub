<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class HelpAndModulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_tickets_stay_private_and_a_switched_off_module_is_refused(): void
    {
        $shop = function (string $slug) {
            $b = Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
            $u = User::factory()->create();
            $u->businesses()->attach($b, ['role' => 'owner']);

            return [$u, ['X-Business-ID' => $b->id]];
        };
        [$a, $ha] = $shop('a');
        [$b, $hb] = $shop('b');

        Sanctum::actingAs($a);
        $this->postJson('/api/v1/support', ['subject' => 'Help', 'message' => 'Please'], $ha)->assertCreated();
        Sanctum::actingAs($b);
        $this->getJson('/api/v1/support', $hb)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/superadmin/tickets')->assertForbidden();

        $admin = User::factory()->create();
        $admin->forceFill(['is_super_admin' => true])->save();
        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/superadmin/tickets')->assertOk()->assertJsonCount(1, 'data');
        $this->putJson('/api/v1/superadmin/modules/reports.view', ['enabled' => false])->assertOk();

        Sanctum::actingAs($a);
        $this->getJson('/api/v1/reports/summary', $ha)->assertForbidden();
    }
}
