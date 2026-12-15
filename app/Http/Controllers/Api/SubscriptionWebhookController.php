<?php
namespace App\Http\Controllers\Api;

use App\Services\SubscriptionPaymentService;
use Illuminate\Http\Request;
use Throwable;

class SubscriptionWebhookController
{
    public function callback(Request $request, SubscriptionPaymentService $payments, string $secret)
    {
        $expected = (string) config('mpesa.callback_secret');
        abort_unless($expected !== '' && hash_equals($expected, $secret), 404);

        try {
            $payments->handleCallback($request->json()->all());
        } catch (Throwable $e) {
            // Answer Safaricom either way; the owner (or the scheduler) can still verify the payment.
            report($e);
        }

        return response()->json(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);
    }
}
