<?php
// Required from inside the tenant group in routes/api.php: salon services, stylists and appointments.
use App\Http\Controllers\Api\SalonController;
use Illuminate\Support\Facades\Route;

Route::controller(SalonController::class)->group(function () {
    Route::get('salon', 'setup');
    Route::post('salon/services', 'storeService');
    Route::put('salon/services/{id}', 'updateService');
    Route::delete('salon/services/{id}', 'destroyService');
    Route::post('salon/stylists', 'storeStylist');
    Route::delete('salon/stylists/{id}', 'destroyStylist');
    Route::get('appointments', 'appointments');
    Route::post('appointments', 'book');
    Route::put('appointments/{id}/status', 'setStatus');
    Route::post('appointments/{id}/bill', 'bill');
});
