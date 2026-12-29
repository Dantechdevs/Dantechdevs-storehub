<?php
// Required from inside the SetTenant group in routes/api.php, so every route here is tenant-scoped.
use App\Http\Controllers\Api\SubscriptionPaymentController;
use App\Http\Middleware\EnsurePermission;
use App\Http\Middleware\EnsureSubscribed;
use Illuminate\Support\Facades\Route;

Route::get('subscription/payments', [SubscriptionPaymentController::class, 'index'])
    ->middleware(EnsurePermission::class.':billing.view');

// An overdue account is read-only, but it must still be able to pay what it owes.
Route::middleware(EnsurePermission::class.':billing.manage')->withoutMiddleware(EnsureSubscribed::class)->group(function () {
    Route::post('subscription/invoices/{id}/pay', [SubscriptionPaymentController::class, 'pay']);
    Route::post('subscription/payments/{id}/verify', [SubscriptionPaymentController::class, 'verify']);
});
