<?php
namespace App\Services;

use App\Models\PaymentAccount;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class DarajaClient
{
    /**
     * With an $account the money goes to that merchant. Without one it goes to the platform
     * (subscription billing).
     *
     * $description (max 13 characters) and $callbackPath default to the customer-order values,
     * so existing callers are unchanged. Subscription payments pass their own.
     */
    public function push(string $phone, int $amount, string $reference, string $description = 'Order',
        string $callbackPath = '/api/v1/webhooks/mpesa/', ?PaymentAccount $account = null): string
    {
        $till = $account?->account_type === 'till';
        $receiver = $till ? $account->till_number : ($account?->shortcode ?? config('mpesa.shortcode'));

        $response = $this->post('/mpesa/stkpush/v1/processrequest', [
            'TransactionType' => $till ? 'CustomerBuyGoodsOnline' : 'CustomerPayBillOnline',
            'Amount' => $amount,
            'PartyA' => $phone,
            'PartyB' => $receiver,
            'PhoneNumber' => $phone,
            'CallBackURL' => rtrim(config('mpesa.callback_url'), '/').$callbackPath.config('mpesa.callback_secret'),
            'AccountReference' => substr($reference, -12),
            'TransactionDesc' => substr($description, 0, 13),
        ], $account);

        if ($response->json('ResponseCode') !== '0') {
            throw new RuntimeException('M-Pesa rejected the request: '.$response->json('errorMessage'));
        }

        return $response->json('CheckoutRequestID');
    }

    /** Null means Safaricom has no final answer yet. */
    public function query(string $checkoutRequestId, ?PaymentAccount $account = null): ?array
    {
        $response = $this->post('/mpesa/stkpushquery/v1/query', ['CheckoutRequestID' => $checkoutRequestId], $account);
        $code = $response->json('ResultCode');

        return $response->successful() && $code !== null
            ? ['ok' => (string) $code === '0', 'text' => (string) $response->json('ResultDesc')]
            : null;
    }

    private function post(string $path, array $body, ?PaymentAccount $account)
    {
        $environment = $account?->environment ?? config('mpesa.env');
        // The platform's own billing account stays on the sandbox for now.
        if (! $account && $environment !== 'sandbox') {
            throw new RuntimeException('Only the M-Pesa sandbox is supported for platform billing.');
        }
        $base = $environment === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
        $shortcode = $account?->shortcode ?? config('mpesa.shortcode');
        $time = now('Africa/Nairobi')->format('YmdHis');

        // One cached token per account, so one merchant's token is never used for another.
        $token = Cache::remember($account ? 'mpesa_token_'.$account->id : 'mpesa_token', 3000,
            fn () => Http::withBasicAuth($account?->consumer_key ?? config('mpesa.key'), $account?->consumer_secret ?? config('mpesa.secret'))
                ->timeout(15)->get($base.'/oauth/v1/generate?grant_type=client_credentials')->throw()->json('access_token'));

        return Http::withToken($token)->timeout(20)->post($base.$path, $body + [
            'BusinessShortCode' => $shortcode,
            'Password' => base64_encode($shortcode.($account?->passkey ?? config('mpesa.passkey')).$time),
            'Timestamp' => $time,
        ]);
    }
}
