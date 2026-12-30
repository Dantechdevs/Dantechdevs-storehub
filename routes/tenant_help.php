<?php
// Inside the SetTenant group. An overdue business must still be able to ask for help.
use App\Http\Controllers\Api\HelpController;
use App\Http\Middleware\EnsureSubscribed;
use Illuminate\Support\Facades\Route;

Route::withoutMiddleware(EnsureSubscribed::class)->controller(HelpController::class)->group(function () {
    Route::get('announcements', 'announcements');
    Route::get('support', 'tickets');
    Route::post('support', 'open')->middleware('throttle:5,1,support');
});
