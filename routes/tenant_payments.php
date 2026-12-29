<?php
// Required from inside the SetTenant group in routes/api.php. Only the owner decides where the money goes.
use App\Http\Controllers\Api\PaymentAccountController;
use App\Http\Middleware\EnsurePermission;
use Illuminate\Support\Facades\Route;

Route::middleware(EnsurePermission::class.':payments.account')->prefix('payment-account')
    ->controller(PaymentAccountController::class)->group(function () {
        Route::get('/', 'show');
        Route::put('/', 'save');
        Route::delete('/', 'disable');
        Route::post('test', 'test')->middleware('throttle:3,1,mpesa-test');
        Route::post('verify', 'verify')->middleware('throttle:10,1,mpesa-test-verify');
    });
