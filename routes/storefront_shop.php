<?php
// Required from inside the v1 group in routes/api.php. Public: a shopper is identified only by the secret cart token.
// Each limiter has its own name (third value) so these counters are not shared with other public routes.
use App\Http\Controllers\Api\StorefrontBookingController;
use App\Http\Controllers\Api\StorefrontCartController;
use App\Http\Controllers\Api\StorefrontCheckoutController;
use Illuminate\Support\Facades\Route;

Route::prefix('stores/{slug}')->group(function () {
    Route::middleware('throttle:60,1,store-salon')->group(function () {
        Route::get('salon', [StorefrontBookingController::class, 'options']);
        Route::get('salon/times', [StorefrontBookingController::class, 'times']);
    });
    Route::post('appointments', [StorefrontBookingController::class, 'book'])->middleware('throttle:5,1,store-book');

    Route::middleware('throttle:10,1,store-write')->group(function () {
        Route::post('cart', [StorefrontCartController::class, 'create']);
        Route::post('checkout', [StorefrontCheckoutController::class, 'checkout']);
    });

    Route::middleware('throttle:120,1,store-read')->group(function () {
        Route::get('cart', [StorefrontCartController::class, 'show']);
        Route::post('cart/items', [StorefrontCartController::class, 'addItem']);
        Route::delete('cart/items/{productId}', [StorefrontCartController::class, 'removeItem']);
        Route::get('orders/{orderNumber}', [StorefrontCheckoutController::class, 'status']);
    });

    Route::post('orders/{orderNumber}/pay', [StorefrontCheckoutController::class, 'pay'])->middleware('throttle:5,1,store-pay');
    Route::post('orders/{orderNumber}/verify', [StorefrontCheckoutController::class, 'verify'])->middleware('throttle:10,1,store-verify');
});
