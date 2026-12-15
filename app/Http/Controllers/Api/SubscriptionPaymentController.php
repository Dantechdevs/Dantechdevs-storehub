<?php
namespace App\Http\Controllers\Api;

use App\Models\SubscriptionPayment;
use App\Services\SubscriptionPaymentService;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class SubscriptionPaymentController
{
    public function index()
    {
        return SubscriptionPayment::latest('id')->paginate(20);
    }

    public function pay(Request $request, SubscriptionPaymentService $payments, int $id)
    {
        $data = $request->validate(['phone' => 'required|string|max:20']);
        $phone = $this->normalise($data['phone']);

        $payment = $payments->start($id, $phone);
        Audit::log('subscription.pay_started', 'invoice', $id, ['payment_id' => $payment->id, 'amount' => (string) $payment->amount]);

        return response()->json([
            'data' => $payment, 'message' => 'Check your phone and enter your M-Pesa PIN.',
        ], 201);
    }

    public function verify(SubscriptionPaymentService $payments, int $id)
    {
        return ['data' => $payments->verify(SubscriptionPayment::findOrFail($id))];
    }

    /** 0712 345 678, +254712345678 and 254712345678 all become 254712345678. */
    private function normalise(string $phone): string
    {
        $digits = preg_replace('/[\s\-()]/', '', $phone);
        $digits = ltrim($digits, '+');
        if (str_starts_with($digits, '0')) {
            $digits = '254'.substr($digits, 1);
        }
        if (! preg_match('/^254[17][0-9]{8}$/', $digits)) {
            throw ValidationException::withMessages(['phone' => 'Enter a Safaricom number like 0712345678.']);
        }

        return $digits;
    }
}
