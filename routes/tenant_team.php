<?php
// Required from inside the SetTenant group in routes/api.php, so every route here is tenant-scoped.
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\ShopTypeController;
use App\Http\Controllers\Api\TeamController;
use App\Http\Middleware\EnsurePermission;
use Illuminate\Support\Facades\Route;

Route::middleware(EnsurePermission::class.':settings.manage')->group(function () {
    Route::get('settings', [SettingsController::class, 'show']);
    Route::put('settings', [SettingsController::class, 'update']);

    Route::post('settings/logo', [SettingsController::class, 'logo']);

    Route::get('settings/shop-type', [ShopTypeController::class, 'index']);
    Route::post('settings/shop-type', [ShopTypeController::class, 'store']);

});

Route::middleware(EnsurePermission::class.':team.manage')->group(function () {
    Route::get('team', [TeamController::class, 'index']);
    Route::post('team', [TeamController::class, 'store']);
    Route::patch('team/{id}', [TeamController::class, 'update']);
    Route::delete('team/{id}', [TeamController::class, 'destroy']);
});
