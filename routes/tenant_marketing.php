<?php
// Required from inside the SetTenant group in routes/api.php, so every route here is tenant-scoped.
use App\Http\Controllers\Api\CouponController;
use App\Http\Middleware\EnsureRole;
use Illuminate\Support\Facades\Route;

// Anyone who can sell may preview a coupon at the till.
Route::post('coupons/check', [CouponController::class, 'check'])
    ->middleware(EnsureRole::class.':owner,manager,sales,sales_attendant');

Route::middleware(EnsureRole::class.':owner,manager')->group(function () {
    Route::get('coupons', [CouponController::class, 'index']);
    Route::post('coupons', [CouponController::class, 'store']);
    Route::patch('coupons/{id}', [CouponController::class, 'update']);
    Route::delete('coupons/{id}', [CouponController::class, 'destroy']);
});
