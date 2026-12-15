<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController
{
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|unique:users',
            'password' => ['required', 'confirmed', Password::min(8)],
            'business_name' => 'required|string|max:120',
        ]);

        [$user, $business] = DB::transaction(function () use ($data) {
            $user = User::create($data);
            $business = Business::create([
                'name' => $data['business_name'],
                'slug' => Str::slug($data['business_name']).'-'.Str::lower(Str::random(6)),
                'country_code' => 'KE',   // Kenya-only until the countries module exists
                'currency_code' => 'KES',
                'trial_ends_at' => now()->addDays(14),
            ]);
            $user->businesses()->attach($business, ['role' => 'owner']);

            return [$user, $business];
        });

        // A mail problem must never undo a finished sign-up; the person can ask for another email.
        try {
            $user->sendEmailVerificationNotification();
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['data' => ['token' => $this->token($user), 'business' => $business]], 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match.']);
        }

        if ($user->is_super_admin) {
            Audit::log('auth.super_admin_login', 'user', $user->id, [], null, $user->id);
        }

        return ['data' => [
            'token' => $this->token($user),
            'businesses' => $user->businesses,
            'is_super_admin' => (bool) $user->is_super_admin,
            'email_verified' => $user->hasVerifiedEmail(),
            'must_change_password' => (bool) $user->must_change_password,
        ]];
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    private function token(User $user): string
    {
        return $user->createToken('api', ['*'], now()->addDays(7))->plainTextToken;
    }
}
