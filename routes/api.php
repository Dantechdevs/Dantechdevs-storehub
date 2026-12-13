<?php
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Middleware\SetTenant;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('webhooks/mpesa/{secret}', [PaymentController::class, 'callback'])->middleware('throttle:60,1');

    Route::middleware('throttle:5,1')->group(function () {
        Route::post('auth/register', [AuthController::class, 'register']);
        Route::post('auth/login', [AuthController::class, 'login']);
    });

    Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);

        Route::middleware(SetTenant::class)->group(function () {
            Route::apiResource('categories', CategoryController::class)->only('index', 'store');
            Route::apiResource('products', ProductController::class)->parameters(['products' => 'id']);

            Route::post('orders/{id}/pay', [PaymentController::class, 'pay']);
            Route::post('payments/{id}/verify', [PaymentController::class, 'verify']);

            Route::controller(OrderController::class)->group(function () {
                Route::get('customers', 'customers');
                Route::post('customers', 'storeCustomer');
                Route::get('orders', 'index');
                Route::post('orders', 'store');
                Route::get('orders/{id}', 'show');
                Route::post('orders/{id}/complete', 'complete');
                Route::post('orders/{id}/cancel', 'cancel');
            });

            Route::controller(InventoryController::class)->group(function () {
                Route::get('locations', 'locations');
                Route::post('locations', 'storeLocation');
                Route::get('inventory', 'index');
                Route::post('inventory/receive', 'receive');
                Route::post('inventory/adjust', 'adjust');
                Route::put('inventory/{id}/reorder-level', 'reorderLevel');
                Route::get('inventory/{id}/movements', 'movements');
            });
        });
    });
});
