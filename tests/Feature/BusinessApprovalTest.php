<?php
namespace Tests\Feature;

use App\Mail\BusinessApproved;
use App\Mail\BusinessRejected;
use App\Models\Business;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BusinessApprovalTest extends TestCase
{
    use RefreshDatabase;

    /** A shop that has just signed up and is waiting for approval. */
    private function applicant(): array
    {
        $this->postJson('/api/v1/auth/register', ['name' => 'Owner', 'email' => 'owner@example.test', 'business_name' => 'Acme',
            'password' => 'Secret-12345', 'password_confirmation' => 'Secret-12345'])->assertCreated();

        return [User::where('email', 'owner@example.test')->firstOrFail(), Business::firstOrFail()];
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_super_admin' => true])->save();
        Sanctum::actingAs($admin);

        return $admin;
    }

    private function setStatus(Business $business, string $to)
    {
        return $this->patchJson("/api/v1/superadmin/businesses/{$business->id}/status", ['status' => $to]);
    }

    public function test_approval_starts_the_trial_that_day_and_moves_the_first_billing_period(): void
    {
        Mail::fake();
        [, $business] = $this->applicant();
        DB::table('subscriptions')->insert([
            'business_id' => $business->id, 'plan_id' => DB::table('subscription_plans')->value('id'),
            'period_start' => $business->trial_ends_at, 'period_end' => $business->trial_ends_at->copy()->addMonth(),
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->travel(10)->days();   // the application waited ten days
        $this->admin();
        $this->setStatus($business, 'active')->assertOk();

        $business->refresh();
        $this->assertSame('active', $business->status);
        $this->assertTrue($business->trial_ends_at->isSameDay(now()->addDays(14)));
        $this->assertNotNull($business->approved_at);
        $this->assertTrue(Carbon::parse(DB::table('subscriptions')->value('period_start'))->isSameDay($business->trial_ends_at));
        $this->assertDatabaseCount('subscription_invoices', 0);
    }

    public function test_reactivating_a_suspended_business_does_not_restart_its_trial_or_email_again(): void
    {
        Mail::fake();
        [, $business] = $this->applicant();
        $this->admin();
        $this->setStatus($business, 'active')->assertOk();
        $trialEnds = $business->fresh()->trial_ends_at;

        $this->setStatus($business, 'suspended')->assertOk();
        $this->travel(5)->days();
        $this->setStatus($business, 'active')->assertOk();

        $this->assertTrue($business->fresh()->trial_ends_at->equalTo($trialEnds));
        Mail::assertSent(BusinessApproved::class, 1);
    }

    public function test_the_owner_is_emailed_when_approved_and_the_email_has_the_store_link(): void
    {
        Mail::fake();
        [, $business] = $this->applicant();
        $this->admin();
        $this->setStatus($business, 'active')->assertOk();

        Mail::assertSent(BusinessApproved::class, fn ($m) => $m->hasTo('owner@example.test') && $m->business->is($business));

        $html = (new BusinessApproved($business->fresh()))->render();
        $this->assertStringContainsString('Acme', $html);
        $this->assertStringContainsString('/store/'.$business->slug, $html);
    }

    public function test_a_mail_problem_never_undoes_an_approval(): void
    {
        [, $business] = $this->applicant();
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('mail server down'));
        $this->admin();

        $this->setStatus($business, 'active')->assertOk();
        $this->assertSame('active', $business->fresh()->status);
    }

    public function test_rejecting_needs_a_reason_records_it_tells_the_owner_and_blocks_the_business(): void
    {
        Mail::fake();
        [$owner, $business] = $this->applicant();
        $admin = $this->admin();
        $reject = "/api/v1/superadmin/businesses/{$business->id}/reject";

        $this->postJson($reject, [])->assertStatus(422);
        $this->postJson($reject, ['reason' => 'abc'])->assertStatus(422);
        $this->postJson($reject, ['reason' => 'We could not verify your business.'])->assertOk()
            ->assertJsonPath('data.status', 'rejected');

        Mail::assertSent(BusinessRejected::class, fn ($m) => $m->hasTo('owner@example.test') && $m->reason === 'We could not verify your business.');
        $this->assertDatabaseHas('audit_logs', ['action' => 'business.rejected', 'business_id' => $business->id]);
        $this->getJson("/api/v1/stores/{$business->slug}")->assertNotFound();

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/my-store', ['X-Business-ID' => $business->id])->assertForbidden()
            ->assertJsonPath('message', 'This application was not approved. Reason: We could not verify your business.');

        // A rejected business can still be approved later, and it can only be rejected while waiting.
        Sanctum::actingAs($admin);
        $this->setStatus($business, 'active')->assertOk();
        $this->assertNull($business->fresh()->rejection_reason);
        $this->postJson($reject, ['reason' => 'Changed my mind.'])->assertStatus(422);

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/my-store', ['X-Business-ID' => $business->id])->assertOk();
    }

    public function test_only_the_super_admin_can_reject(): void
    {
        [$owner, $business] = $this->applicant();
        Sanctum::actingAs($owner);

        $this->postJson("/api/v1/superadmin/businesses/{$business->id}/reject", ['reason' => 'Not allowed to do this.'])->assertForbidden();
        $this->assertSame('pending', $business->fresh()->status);
    }

    public function test_switched_off_modules_are_read_once_per_request(): void
    {
        DB::enableQueryLog();
        foreach (range(1, 5) as $ignored) {
            Permissions::for('owner');
        }
        $reads = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], 'disabled_modules'))->count();
        $this->assertSame(1, $reads);

        DB::table('disabled_modules')->insert(['key' => 'ai.use']);
        $this->assertContains('ai.use', Permissions::for('owner'));   // still the answer read earlier in this request
        Permissions::flush();
        $this->assertNotContains('ai.use', Permissions::for('owner'));
    }
}
