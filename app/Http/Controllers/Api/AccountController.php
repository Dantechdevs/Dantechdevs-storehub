<?php
namespace App\Http\Controllers\Api;

use App\Models\User;
use App\Support\Audit;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AccountController
{
    /** Same answer whether or not the email has an account, so this cannot be used to find customers. */
    public function forgotPassword(Request $request)
    {
        $data = $request->validate(['email' => 'required|email']);

        try {
            Password::sendResetLink(['email' => $data['email']]);
        } catch (\Throwable $e) {
            report($e);
        }

        return ['message' => 'If that email has an account, a reset link is on its way.'];
    }

    public function resetPassword(Request $request)
    {
        $request->validate([
            'token' => 'required|string',
            'email' => 'required|email',
            'password' => ['required', 'confirmed', PasswordRule::min(8)],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill(['password' => $password, 'must_change_password' => false])->save();
                if (! $user->hasVerifiedEmail()) {
                    $user->markEmailAsVerified();   // they just proved they own this inbox
                }
                $user->tokens()->delete();          // sign out every device
                event(new PasswordReset($user));
                Audit::log('auth.password_reset', 'user', $user->id, [], null, $user->id);
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'This reset link is invalid or has expired.']);
        }

        return ['message' => 'Password updated. You can sign in now.'];
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => 'required|string',
            'password' => ['required', 'confirmed', 'different:current_password', PasswordRule::min(8)],
        ]);
        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Your current password is not correct.']);
        }

        $user->forceFill(['password' => $data['password'], 'must_change_password' => false])->save();

        // Keep this device signed in; end every other session.
        $current = $user->currentAccessToken();
        $keep = $current instanceof PersonalAccessToken ? $current->id : null;
        $user->tokens()->when($keep, fn ($q) => $q->where('id', '!=', $keep))->delete();
        Audit::log('auth.password_change', 'user', $user->id);

        return ['message' => 'Password changed.'];
    }

    public function resendVerification(Request $request)
    {
        $user = $request->user();
        if (! $user->hasVerifiedEmail()) {
            $user->sendEmailVerificationNotification();
        }

        return ['message' => 'If your email is not verified yet, a new link is on its way.'];
    }

    /** Opened from the email (signed link), then sends the person on to the web app. */
    public function verifyEmail(int $id, string $hash)
    {
        $user = User::find($id);
        abort_unless($user && hash_equals(sha1($user->getEmailForVerification()), $hash), 403, 'Invalid verification link.');

        if (! $user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
        }

        return redirect()->away(rtrim(config('storehub.frontend_url'), '/').'/email-verified');
    }
}
