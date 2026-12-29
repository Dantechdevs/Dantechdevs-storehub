<?php
// Required from inside the SetTenant group in routes/api.php, so every route here is tenant-scoped.
use App\Http\Controllers\Api\AiController;
use App\Http\Middleware\EnsurePermission;
use Illuminate\Support\Facades\Route;

Route::prefix('ai')->middleware([EnsurePermission::class.':ai.use', 'throttle:20,1,ai'])->group(function () {
    Route::post('chat', [AiController::class, 'chat']);
    Route::post('product-description', [AiController::class, 'productDescription']);
    Route::post('marketing-copy', [AiController::class, 'marketingCopy']);
    Route::get('usage', [AiController::class, 'usage']);
});
