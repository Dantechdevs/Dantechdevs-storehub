<?php
// Required at the top of the v1 group in routes/api.php. Public: protected by the secret in the URL,
// and the outcome is only ever decided by asking M-Pesa directly (STK Query).
use App\Http\Controllers\Api\SubscriptionWebhookController;
use Illuminate\Support\Facades\Route;

Route::post('webhooks/mpesa-subscription/{secret}', [SubscriptionWebhookController::class, 'callback'])
    ->middleware('throttle:60,1');
