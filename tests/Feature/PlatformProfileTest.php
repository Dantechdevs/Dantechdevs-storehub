<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlatformProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_announcements_reach_their_audience_and_the_profile_is_saved(): void
    {
        $shop = Business::create(['name' => 'a', 'slug' => 'a', 'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
        $shop->forceFill(['status' => 'active'])->save();
        $owner = User::factory()->create();
        $owner->businesses()->attach($shop, ['role' => 'owner']);
        $admin = User::factory()->create();
        $admin->forceFill(['is_super_admin' => true])->save();

        Sanctum::actingAs($admin);
        foreach (['all', 'active', 'pending'] as $audience) {
            $this->postJson('/api/v1/superadmin/announcements', ['title' => $audience, 'body' => 'x', 'audience' => $audience])->assertCreated();
        }
        $billing = ['trial_days' => 14, 'due_days' => 7, 'grace_days' => 3];
        $this->postJson('/api/v1/superadmin/billing-settings', $billing + ['platform_name' => 'StoreHub', 'tax_draft' => true])->assertOk();
        $this->getJson('/api/v1/superadmin/settings')->assertJsonPath('profile.platform_name', 'StoreHub')->assertJsonPath('profile.tax_draft', '1');

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/announcements', ['X-Business-ID' => $shop->id])->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonMissing(['title' => 'pending']);
    }
}
