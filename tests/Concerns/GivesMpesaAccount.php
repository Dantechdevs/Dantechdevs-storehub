<?php
namespace Tests\Concerns;

use App\Models\PaymentAccount;

trait GivesMpesaAccount
{
    /** Call while the shop is the current tenant. */
    private function mpesaAccount(array $extra = []): PaymentAccount
    {
        return PaymentAccount::create($extra + ['account_type' => 'paybill', 'shortcode' => '174379',
            'consumer_key' => 'ck', 'consumer_secret' => 'cs', 'passkey' => 'pk',
            'environment' => 'sandbox', 'status' => 'verified', 'verified_at' => now()]);
    }
}
