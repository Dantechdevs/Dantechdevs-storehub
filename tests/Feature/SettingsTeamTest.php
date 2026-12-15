<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SettingsTeamTest extends TestCase
{
    use RefreshDatabase;

    private function business(string $name = 'Shop'): Business
    {
        return Business::create([
            'name' => $name, 'slug' => str($name)->slug().'-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
    }

    private function member(Business $b, string $role): User
    {
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);

        return $u;
    }

    private function as(User $u, Business $b): static
    {
        Sanctum::actingAs($u);

        return $this->withHeader('X-Business-ID', (string) $b->id);
    }

    public function test_owner_reads_and_updates_settings_but_not_currency(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');

        $this->as($owner, $b)->putJson('/api/v1/settings', [
            'phone' => '0712345678', 'timezone' => 'Africa/Nairobi', 'currency_code' => 'USD',
        ])->assertOk()->assertJsonPath('data.phone', '0712345678');

        $this->as($owner, $b)->getJson('/api/v1/settings')->assertOk()->assertJsonPath('data.currency_code', 'KES');
    }

    public function test_staff_roles_cannot_use_settings_or_team(): void
    {
        $b = $this->business();
        $clerk = $this->member($b, 'sales_attendant');

        $this->as($clerk, $b)->getJson('/api/v1/settings')->assertForbidden();
        $this->as($clerk, $b)->putJson('/api/v1/settings', ['phone' => '1'])->assertForbidden();
        $this->as($clerk, $b)->getJson('/api/v1/team')->assertForbidden();
    }

    public function test_settings_only_touch_the_current_business(): void
    {
        $a = $this->business('A shop');
        $other = $this->business('B shop');
        $owner = $this->member($a, 'owner');

        $this->as($owner, $a)->putJson('/api/v1/settings', ['name' => 'Renamed'])->assertOk();

        $this->assertSame('B shop', $other->fresh()->name);
        $this->assertSame('Renamed', $a->fresh()->name);
        $this->as($owner, $other)->getJson('/api/v1/settings')->assertForbidden();
    }

    public function test_owner_adds_changes_and_removes_staff(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');

        $id = $this->as($owner, $b)->postJson('/api/v1/team', [
            'name' => 'Amina', 'email' => 'amina@example.test', 'role' => 'sales_attendant', 'password' => 'Secret-12345',
        ])->assertCreated()->assertJsonPath('data.role', 'sales_attendant')->json('data.id');

        $this->as($owner, $b)->patchJson("/api/v1/team/$id", ['role' => 'inventory_officer'])
            ->assertOk()->assertJsonPath('data.role', 'inventory_officer');

        $this->as($owner, $b)->deleteJson("/api/v1/team/$id")->assertNoContent();
        $this->assertDatabaseMissing('business_users', ['business_id' => $b->id, 'user_id' => $id]);
        $this->assertDatabaseHas('users', ['id' => $id]);   // the account itself is kept
    }

    public function test_the_owner_role_cannot_be_assigned_changed_or_removed(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $manager = $this->member($b, 'manager');

        $this->as($owner, $b)->postJson('/api/v1/team', [
            'name' => 'X', 'email' => 'x@example.test', 'role' => 'owner', 'password' => 'Secret-12345',
        ])->assertUnprocessable();

        $this->as($owner, $b)->deleteJson("/api/v1/team/{$owner->id}")->assertUnprocessable();
        $this->as($manager, $b)->deleteJson("/api/v1/team/{$owner->id}")->assertForbidden();
        $this->as($manager, $b)->patchJson("/api/v1/team/{$owner->id}", ['role' => 'sales_attendant'])->assertForbidden();
        $this->assertDatabaseHas('business_users', ['user_id' => $owner->id, 'role' => 'owner']);
    }

    public function test_a_manager_cannot_create_or_remove_managers(): void
    {
        $b = $this->business();
        $this->member($b, 'owner');
        $manager = $this->member($b, 'manager');
        $peer = $this->member($b, 'manager');

        $this->as($manager, $b)->postJson('/api/v1/team', [
            'name' => 'M', 'email' => 'm@example.test', 'role' => 'manager', 'password' => 'Secret-12345',
        ])->assertForbidden();
        $this->as($manager, $b)->deleteJson("/api/v1/team/{$peer->id}")->assertForbidden();
    }

    public function test_team_is_isolated_between_businesses(): void
    {
        $a = $this->business('A shop');
        $b = $this->business('B shop');
        $ownerA = $this->member($a, 'owner');
        $staffB = $this->member($b, 'sales_attendant');

        $this->as($ownerA, $a)->patchJson("/api/v1/team/{$staffB->id}", ['role' => 'manager'])->assertNotFound();
        $this->as($ownerA, $a)->deleteJson("/api/v1/team/{$staffB->id}")->assertNotFound();
        $this->as($ownerA, $a)->getJson('/api/v1/team')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_adding_someone_already_on_the_team_is_rejected(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $staff = $this->member($b, 'sales_attendant');

        $this->as($owner, $b)->postJson('/api/v1/team', [
            'name' => 'Dup', 'email' => $staff->email, 'role' => 'manager', 'password' => 'Secret-12345',
        ])->assertUnprocessable();
    }
}
