<?php
namespace App\Http\Controllers\Api;

use App\Models\PaymentTransaction;
use App\Services\PaymentService;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class PaymentController
{
    public function pay(Request $request, PaymentService $payments, int $id)
    {
        $this->authorizeSales($request);
        $phone = $request->validate(['phone' => ['required', 'regex:/^(\+?254|0)[17][0-9]{8}$/']])['phone'];
        $phone = '254'.substr(preg_replace('/\D/', '', $phone), -9);

        return response()->json(['data' => $payments->start($id, $phone)], 202);
    }

    public function verify(Request $request, PaymentService $payments, int $id)
    {
        $this->authorizeSales($request);

        return ['data' => $payments->verify(PaymentTransaction::findOrFail($id))];
    }

    public function callback(Request $request, PaymentService $payments, string $secret)
    {
        $expected = (string) config('mpesa.callback_secret');
        abort_unless($expected !== '' && hash_equals($expected, $secret), 404);

        $stk = (array) $request->input('Body.stkCallback');
        $checkout = (string) ($stk['CheckoutRequestID'] ?? '');
        DB::table('payment_callbacks')->insert(['checkout_request_id' => substr($checkout, 0, 100),
            'payload' => json_encode($request->all()), 'created_at' => now(), 'updated_at' => now()]);

        // The tenant comes from our own record, never from the request.
        $payment = $checkout === '' ? null : PaymentTransaction::withoutGlobalScope('business')
            ->where('checkout_request_id', $checkout)->first();

        if ($payment) {
            $items = collect($stk['CallbackMetadata']['Item'] ?? [])->pluck('Value', 'Name');
            Tenant::set($payment->business_id);
            try {
                if (! isset($items['Amount']) || (float) $items['Amount'] === (float) $payment->amount) {
                    $payments->verify($payment, $items['MpesaReceiptNumber'] ?? null);
                }
            } catch (Throwable $e) {
                report($e);   // stays pending; the verify endpoint can retry
            } finally {
                Tenant::forget();
            }
        }

        return ['ResultCode' => 0, 'ResultDesc' => 'Accepted'];
    }

    private function authorizeSales(Request $request): void
    {
        abort_unless(in_array($request->attributes->get('role'), ['owner', 'manager', 'sales']), 403);
    }
}
