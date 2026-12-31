<?php
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\MyStoreController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\StorefrontController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\SuperAdminController;
use App\Http\Middleware\EnsureSubscribed;
use App\Http\Middleware\EnsureSuperAdmin;
use App\Http\Middleware\SetTenant;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    require __DIR__.'/auth_extra.php';
    require __DIR__.'/billing_public.php';
    require __DIR__.'/storefront_shop.php';
    Route::post('webhooks/mpesa/{secret}', [PaymentController::class, 'callback'])->middleware('throttle:60,1');

    Route::middleware('throttle:60,1')->controller(StorefrontController::class)->group(function () {
        Route::get('stores/{slug}', 'show');
        Route::get('stores/{slug}/products', 'products');
    });

    Route::middleware('throttle:60,1,store-categories')->get('stores/{slug}/categories', [StorefrontController::class, 'categories']);

    Route::middleware('throttle:5,1')->group(function () {
        Route::post('auth/register', [AuthController::class, 'register']);
        Route::post('auth/login', [AuthController::class, 'login']);
    });

    Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);

        Route::middleware(EnsureSuperAdmin::class)->prefix('superadmin')->controller(SuperAdminController::class)->group(function () {
            Route::get('overview', 'overview');
            Route::get('businesses', 'businesses');
            Route::get('audit-logs', 'auditLogs');
            Route::patch('businesses/{business}/status', 'updateStatus');
            Route::post('businesses/{business}/reject', 'reject');
            Route::post('billing-settings', 'updateBilling');

            Route::controller(\App\Http\Controllers\Api\SuperAdminPlatformController::class)->group(function () {
                Route::get('insights', 'insights');
                Route::get('businesses/{business}', 'business');
                Route::get('payments', 'payments');
                Route::get('plans', 'plans');
                Route::get('industries', 'industries');
                Route::get('users', 'users');
                Route::get('transactions', 'transactions');
                Route::get('settings', 'settings');
                Route::put('plans/{plan}', 'updatePlan');
                Route::put('businesses/{business}/industry', 'setIndustry');
                Route::put('businesses/{business}/modules/{key}', 'setModule');
            });
            Route::controller(\App\Http\Controllers\Api\SuperAdminHelpController::class)->group(function () {
                Route::get('modules', 'modules');
                Route::put('modules/{key}', 'setModule');
                Route::get('announcements', 'announcements');
                Route::post('announcements', 'publish');
                Route::delete('announcements/{id}', 'remove');
                Route::get('tickets', 'tickets');
                Route::put('tickets/{id}', 'reply');
            });
        });

        Route::middleware([SetTenant::class, EnsureSubscribed::class])->group(function () {
            Route::apiResource('categories', CategoryController::class)->only('index', 'store');
            Route::apiResource('suppliers', \App\Http\Controllers\Api\SupplierController::class)
                ->only('index', 'store', 'update', 'destroy')->parameters(['suppliers' => 'id']);
            // Registered before the products resource so "images" is never read as a product id.
            Route::post('products/images/import', [\App\Http\Controllers\Api\ProductImageBulkController::class, 'import'])->middleware('throttle:10,1,photo-import');
            Route::get('products/images/export', [\App\Http\Controllers\Api\ProductImageBulkController::class, 'export'])->middleware('throttle:5,1,photo-export');
            Route::apiResource('products', ProductController::class)->parameters(['products' => 'id']);
            Route::post('products/{id}/variants', [ProductController::class, 'storeVariants']);
            Route::post('products/{id}/image', [\App\Http\Controllers\Api\ProductImageController::class, 'store']);
            Route::delete('products/{id}/image', [\App\Http\Controllers\Api\ProductImageController::class, 'destroy']);

            Route::get('my-store', MyStoreController::class);
            Route::get('my-store/hub', \App\Http\Controllers\Api\IndustryHubController::class);
            require __DIR__.'/tenant_team.php';
            require __DIR__.'/tenant_help.php';
            require __DIR__.'/tenant_marketing.php';
            require __DIR__.'/tenant_ai.php';
            require __DIR__.'/tenant_audit.php';
            require __DIR__.'/tenant_billing.php';
            require __DIR__.'/tenant_payments.php';
            require __DIR__.'/tenant_restaurant.php';
            require __DIR__.'/tenant_salon.php';
            Route::get('prescriptions', [\App\Http\Controllers\Api\PrescriptionController::class, 'register']);
            Route::put('products/{id}/prescription', [\App\Http\Controllers\Api\PrescriptionController::class, 'mark']);
            Route::get('serials', [\App\Http\Controllers\Api\SerialController::class, 'available']);
            Route::get('serials/lookup', [\App\Http\Controllers\Api\SerialController::class, 'lookup']);
            Route::get('serials/pending', [\App\Http\Controllers\Api\SerialController::class, 'pending']);
            Route::post('serials/assign', [\App\Http\Controllers\Api\SerialController::class, 'assign']);
            Route::post('serials', [\App\Http\Controllers\Api\SerialController::class, 'store']);
            Route::delete('serials/{id}', [\App\Http\Controllers\Api\SerialController::class, 'destroy']);
            Route::get('reports/summary', [ReportController::class, 'summary']);
            Route::get('reports/analysis', \App\Http\Controllers\Api\ReportAnalysisController::class);

            Route::get('subscription', [SubscriptionController::class, 'show']);
            Route::put('subscription/plan', [SubscriptionController::class, 'changePlan']);
            Route::get('subscription/invoices', [SubscriptionController::class, 'invoices']);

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
                Route::post('orders/{id}/pay-cash', 'payCash');
            });

            Route::controller(\App\Http\Controllers\Api\DocumentController::class)->group(function () {
                Route::get('documents', 'index');
                Route::post('documents', 'store');
                Route::get('documents/{id}', 'show');
                Route::post('documents/{id}/invoice', 'invoice');
                Route::post('documents/{id}/payments', 'pay');
                Route::post('documents/{id}/cancel', 'cancel');
            });

            Route::controller(InventoryController::class)->group(function () {
                Route::get('locations', 'locations');
                Route::post('locations', 'storeLocation');
                Route::get('inventory', 'index');
                Route::post('inventory/receive', 'receive');
                Route::post('inventory/adjust', 'adjust');
                Route::get('inventory/batches', 'batches');
                Route::post('inventory/batches/{id}/write-off', 'writeOff');
                Route::put('inventory/{id}/reorder-level', 'reorderLevel');
                Route::get('inventory/{id}/movements', 'movements');
            });
        });
    });
});
