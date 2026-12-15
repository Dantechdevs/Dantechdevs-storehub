<?php
namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    private function register(string $email = 'owner@example.test'): array
    {
        $res = $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner', 'email' => $email, 'password' => 'Secret-12345',
            'password_confirmation' => 'Secret-12345', 'business_name' => 'Test Shop',
        ])->assertCreated();

        return [$res->json('data.token'), $res->json('data.business.id')];
    }

    /** Each person is a fresh login: drop the guard's cached user between requests. */
    private function bearer(string $token): static
    {
        app('auth')->forgetGuards();

        return $this->withToken($token);
    }

    public function test_forgot_password_answers_the_same_for_unknown_emails(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $known = $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk()->json();
        Notification::assertSentTo($user, ResetPassword::class);

        Notification::fake();
        $unknown = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.test'])->assertOk()->json();
        Notification::assertNothingSent();

        $this->assertSame($known, $unknown);
    }

    public function test_the_reset_email_links_to_the_web_app(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $n) use ($user) {
            $url = $n->toMail($user)->actionUrl;

            return str_starts_with($url, config('storehub.frontend_url').'/reset-password?token=')
                && str_contains($url, urlencode($user->email));
        });
    }

    public function test_a_reset_works_once_and_signs_out_every_device(): void
    {
        $user = User::factory()->unverified()->create();
        $user->createToken('old');
        $token = Password::createToken($user);
        $body = ['token' => $token, 'email' => $user->email, 'password' => 'Brand-new-123', 'password_confirmation' => 'Brand-new-123'];

        $this->postJson('/api/v1/auth/reset-password', $body)->assertOk();
        $this->postJson('/api/v1/auth/reset-password', $body)->assertUnprocessable();   // link is single-use

        $user->refresh();
        $this->assertSame(0, $user->tokens()->count());
        $this->assertTrue($user->hasVerifiedEmail());
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Brand-new-123'])->assertOk();
        $this->assertTrue(AuditLog::where('action', 'auth.password_reset')->where('user_id', $user->id)->exists());
    }

    public function test_a_bad_reset_token_is_rejected(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => 'nope', 'email' => $user->email, 'password' => 'Brand-new-123', 'password_confirmation' => 'Brand-new-123',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_registering_sends_a_verification_email_and_the_link_verifies(): void
    {
        Notification::fake();
        $this->register();
        $user = User::where('email', 'owner@example.test')->firstOrFail();
        Notification::assertSentTo($user, VerifyEmail::class);
        $this->assertFalse($user->hasVerifiedEmail());

        $url = URL::temporarySignedRoute('verification.verify', now()->addHour(),
            ['id' => $user->id, 'hash' => sha1($user->email)]);
        $this->get($url)->assertRedirect(config('storehub.frontend_url').'/email-verified');
        $this->assertTrue($user->fresh()->hasVerifiedEmail());
    }

    public function test_verification_links_cannot_be_forged(): void
    {
        $user = User::factory()->unverified()->create();

        $this->get("/api/v1/auth/verify-email/{$user->id}/".sha1($user->email))->assertForbidden();   // not signed
        $wrong = URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $user->id, 'hash' => 'wrong']);
        $this->get($wrong)->assertForbidden();
        $this->assertFalse($user->fresh()->hasVerifiedEmail());
    }

    public function test_change_password_needs_the_current_one(): void
    {
        [$token] = $this->register();

        $this->bearer($token)->postJson('/api/v1/auth/change-password', [
            'current_password' => 'wrong', 'password' => 'Another-pass-1', 'password_confirmation' => 'Another-pass-1',
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->bearer($token)->postJson('/api/v1/auth/change-password', [
            'current_password' => 'Secret-12345', 'password' => 'Another-pass-1', 'password_confirmation' => 'Another-pass-1',
        ])->assertOk();

        $this->postJson('/api/v1/auth/login', ['email' => 'owner@example.test', 'password' => 'Another-pass-1'])->assertOk();
    }

    public function test_a_new_team_member_must_choose_their_own_password_before_anything_else(): void
    {
        [$ownerToken, $businessId] = $this->register();

        $this->bearer($ownerToken)->withHeader('X-Business-ID', (string) $businessId)->postJson('/api/v1/team', [
            'name' => 'Amina', 'email' => 'amina@example.test', 'role' => 'sales_attendant', 'password' => 'Temp-pass-123',
        ])->assertCreated();

        $login = $this->postJson('/api/v1/auth/login', ['email' => 'amina@example.test', 'password' => 'Temp-pass-123'])
            ->assertOk()->assertJsonPath('data.must_change_password', true);
        $staff = $login->json('data.token');

        $this->bearer($staff)->withHeader('X-Business-ID', (string) $businessId)->getJson('/api/v1/orders')
            ->assertForbidden()->assertJsonPath('code', 'password_change_required');

        $this->bearer($staff)->postJson('/api/v1/auth/change-password', [
            'current_password' => 'Temp-pass-123', 'password' => 'My-own-pass-1', 'password_confirmation' => 'My-own-pass-1',
        ])->assertOk();

        $this->bearer($staff)->withHeader('X-Business-ID', (string) $businessId)->getJson('/api/v1/orders')->assertOk();
    }
}
