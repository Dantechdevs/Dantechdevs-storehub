<?php
// Required at the top of the v1 group in routes/api.php. Public except where noted.
use App\Http\Controllers\Api\AccountController;
use Illuminate\Support\Facades\Route;

// The sign-up form needs the list before anyone is logged in.
Route::get('auth/business-types', fn () => ['data' => collect(config('shop_types'))
    ->map(fn ($t, $key) => ['key' => $key, 'label' => $t['label']])->values()])->middleware('throttle:60,1,business-types');

Route::post('auth/forgot-password', [AccountController::class, 'forgotPassword'])->middleware('throttle:6,1');
Route::post('auth/reset-password', [AccountController::class, 'resetPassword'])->middleware('throttle:6,1');

// The name is what Laravel's verification email looks for when it builds the link.
Route::get('auth/verify-email/{id}/{hash}', [AccountController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:6,1'])->name('verification.verify');

Route::middleware(['auth:sanctum', 'throttle:20,1'])->group(function () {
    Route::post('auth/change-password', [AccountController::class, 'changePassword']);
    Route::post('auth/resend-verification', [AccountController::class, 'resendVerification']);
});
