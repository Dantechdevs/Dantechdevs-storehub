<?php
namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class DarajaClient
{
    /**
     * $description (max 13 characters) and $callbackPath default to the customer-order values,
     * so existing callers are unchanged. Subscription payments pass their own.
     */
    public function push(string $phone, int $amount, string $reference, string $description = 'Order',
        string $callbackPath = '/api/v1/webhooks/mpesa/'): string
    {
        $response = $this->post('/mpesa/stkpush/v1/processrequest', [
            'TransactionType' => 'CustomerPayBillOnline',
            'Amount' => $amount,
            'PartyA' => $phone,
            'PartyB' => config('mpesa.shortcode'),
            'PhoneNumber' => $phone,
            'CallBackURL' => rtrim(config('mpesa.callback_url'), '/').$callbackPath.config('mpesa.callback_secret'),
            'AccountReference' => substr($reference, -12),
            'TransactionDesc' => substr($description, 0, 13),
        ]);

        if ($response->json('ResponseCode') !== '0') {
            throw new RuntimeException('M-Pesa rejected the request: '.$response->json('errorMessage'));
        }

        return $response->json('CheckoutRequestID');
    }

    /** Null means Safaricom has no final answer yet. */
    public function query(string $checkoutRequestId): ?array
    {
        $response = $this->post('/mpesa/stkpushquery/v1/query', ['CheckoutRequestID' => $checkoutRequestId]);
        $code = $response->json('ResultCode');

        return $response->successful() && $code !== null
            ? ['ok' => (string) $code === '0', 'text' => (string) $response->json('ResultDesc')]
            : null;
    }

    private function post(string $path, array $body)
    {
        // Sandbox only until each merchant can store their own credentials.
        if (config('mpesa.env') !== 'sandbox') {
            throw new RuntimeException('Only the M-Pesa sandbox is supported.');
        }
        $base = 'https://sandbox.safaricom.co.ke';
        $time = now('Africa/Nairobi')->format('YmdHis');

        $token = Cache::remember('mpesa_token', 3000, fn () => Http::withBasicAuth(config('mpesa.key'), config('mpesa.secret'))
            ->timeout(15)->get($base.'/oauth/v1/generate?grant_type=client_credentials')->throw()->json('access_token'));

        return Http::withToken($token)->timeout(20)->post($base.$path, $body + [
            'BusinessShortCode' => config('mpesa.shortcode'),
            'Password' => base64_encode(config('mpesa.shortcode').config('mpesa.passkey').$time),
            'Timestamp' => $time,
        ]);
    }
}
