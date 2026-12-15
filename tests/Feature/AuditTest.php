<?php
namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Business;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use LogicException;
use Tests\TestCase;

class AuditTest extends TestCase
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

    private function superAdmin(): User
    {
        $u = User::factory()->create();
        $u->forceFill(['is_super_admin' => true])->save();

        return $u;
    }

    private function as(User $u, ?Business $b = null): static
    {
        Sanctum::actingAs($u);

        return $b ? $this->withHeader('X-Business-ID', (string) $b->id) : $this;
    }

    public function test_suspending_a_business_is_recorded_with_who_and_what_changed(): void
    {
        $biz = $this->business();
        $admin = $this->superAdmin();

        $this->as($admin)->patchJson("/api/v1/superadmin/businesses/{$biz->id}/status", ['status' => 'suspended'])->assertOk();

        $row = AuditLog::where('action', 'business.status')->firstOrFail();
        $this->assertSame($admin->id, $row->user_id);
        $this->assertSame($biz->id, $row->business_id);
        $this->assertSame(['from' => 'active', 'to' => 'suspended'], $row->meta);
        $this->assertNotNull($row->ip);
    }

    public function test_a_change_that_changes_nothing_is_not_logged(): void
    {
        $biz = $this->business();
        $this->as($this->superAdmin())->patchJson("/api/v1/superadmin/businesses/{$biz->id}/status", ['status' => 'active'])->assertOk();

        $this->assertSame(0, AuditLog::count());
    }

    public function test_only_super_admin_reads_the_platform_log(): void
    {
        $biz = $this->business();
        $owner = $this->member($biz, 'owner');
        Audit::log('test.action', null, null, [], $biz->id);

        $this->as($owner, $biz)->getJson('/api/v1/superadmin/audit-logs')->assertForbidden();
        $this->as($this->superAdmin())->getJson('/api/v1/superadmin/audit-logs?action=test.action')
            ->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_team_changes_are_recorded_and_never_contain_the_password(): void
    {
        $biz = $this->business();
        $owner = $this->member($biz, 'owner');

        $id = $this->as($owner, $biz)->postJson('/api/v1/team', [
            'name' => 'Amina', 'email' => 'amina@example.test', 'role' => 'sales_attendant', 'password' => 'Secret-12345',
        ])->assertCreated()->json('data.id');
        $this->as($owner, $biz)->patchJson("/api/v1/team/$id", ['role' => 'inventory_officer'])->assertOk();
        $this->as($owner, $biz)->deleteJson("/api/v1/team/$id")->assertNoContent();

        $this->assertSame(['team.add', 'team.role_change', 'team.remove'],
            AuditLog::where('business_id', $biz->id)->orderBy('id')->pluck('action')->all());
        $this->assertStringNotContainsString('Secret-12345', json_encode(AuditLog::all()->toArray()));
        $this->assertSame(['from' => 'sales_attendant', 'to' => 'inventory_officer'],
            AuditLog::where('action', 'team.role_change')->first()->meta);
    }

    public function test_settings_and_coupon_actions_are_recorded(): void
    {
        $biz = $this->business();
        $owner = $this->member($biz, 'owner');

        $this->as($owner, $biz)->putJson('/api/v1/settings', ['phone' => '0712345678'])->assertOk();
        $cid = $this->as($owner, $biz)->postJson('/api/v1/coupons', ['code' => 'SAVE10', 'type' => 'percent', 'value' => 10])->json('data.id');
        $this->as($owner, $biz)->deleteJson("/api/v1/coupons/$cid")->assertNoContent();

        $this->assertSame(['fields' => ['phone']], AuditLog::where('action', 'settings.update')->first()->meta);
        $this->assertTrue(AuditLog::where('action', 'coupon.create')->exists());
        $this->assertTrue(AuditLog::where('action', 'coupon.delete')->exists());
    }

    public function test_an_owner_sees_only_their_own_businesss_trail(): void
    {
        $a = $this->business('A shop');
        $b = $this->business('B shop');
        $ownerA = $this->member($a, 'owner');
        $manager = $this->member($a, 'manager');
        Audit::log('mine', null, null, [], $a->id);
        Audit::log('theirs', null, null, [], $b->id);

        $this->as($ownerA, $a)->getJson('/api/v1/audit-log')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.action', 'mine');
        $this->as($manager, $a)->getJson('/api/v1/audit-log')->assertForbidden();
    }

    public function test_entries_cannot_be_edited_or_deleted_through_the_app(): void
    {
        Audit::log('keep.me');
        $row = AuditLog::firstOrFail();

        $this->expectException(LogicException::class);
        try {
            $row->update(['action' => 'changed']);
        } finally {
            $this->assertSame('keep.me', DB::table('audit_logs')->value('action'));
        }
    }

    public function test_deleting_is_refused_too(): void
    {
        Audit::log('keep.me');

        $this->expectException(LogicException::class);
        AuditLog::firstOrFail()->delete();
    }

    public function test_credential_like_keys_are_dropped(): void
    {
        Audit::log('x', null, null, ['password' => 'p', 'api_token' => 't', 'role' => 'manager']);

        $this->assertSame(['role' => 'manager'], AuditLog::firstOrFail()->meta);
    }
}
