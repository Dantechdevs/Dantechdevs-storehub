<?php
// Required from inside the tenant group in routes/api.php: tables and the kitchen queue.
use App\Http\Controllers\Api\RestaurantController;
use Illuminate\Support\Facades\Route;

Route::controller(RestaurantController::class)->group(function () {
    Route::get('tables', 'tables');
    Route::post('tables', 'storeTable');
    Route::put('tables/{id}', 'updateTable');
    Route::delete('tables/{id}', 'destroyTable');
    Route::get('kitchen', 'kitchen');
    Route::put('orders/{id}/kitchen', 'advance');
});
