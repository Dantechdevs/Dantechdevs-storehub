<?php
namespace App\Console\Commands;

use App\Models\SubscriptionPayment;
use App\Services\SubscriptionPaymentService;
use Illuminate\Console\Command;
use Throwable;

class ReconcileSubscriptionPayments extends Command
{
    protected $signature = 'storehub:reconcile-subscription-payments';
    protected $description = 'Ask M-Pesa about subscription payments that never got an answer';

    public function handle(SubscriptionPaymentService $payments): int
    {
        $pending = SubscriptionPayment::withoutGlobalScopes()
            ->where('status', 'pending')->whereNotNull('checkout_request_id')
            ->where('created_at', '<', now()->subMinutes(2))->where('created_at', '>', now()->subDay())
            ->orderBy('id')->limit(100)->get();

        foreach ($pending as $payment) {
            try {
                $payments->verifyAsTenant($payment);
            } catch (Throwable $e) {
                report($e);
            }
        }
        $this->info("Checked {$pending->count()} pending payment(s).");

        return self::SUCCESS;
    }
}
