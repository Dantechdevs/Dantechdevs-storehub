<?php
namespace App\Services;

use App\Models\SubscriptionInvoice;
use App\Models\SubscriptionPayment;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

class SubscriptionPaymentService
{
    public const CALLBACK_PATH = '/api/v1/webhooks/mpesa-subscription/';

    public function __construct(private DarajaClient $daraja) {}

    /** Runs inside the current tenant. */
    public function start(int $invoiceId, string $phone): SubscriptionPayment
    {
        $invoice = null;
        $payment = DB::transaction(function () use ($invoiceId, $phone, &$invoice) {
            $invoice = SubscriptionInvoice::lockForUpdate()->findOrFail($invoiceId);
            $amount = (float) $invoice->amount;

            $this->refuseIf($invoice->paid_at !== null, 'This invoice is already paid.');
            $this->refuseIf($invoice->currency_code !== 'KES', 'M-Pesa can only pay invoices in KES.');
            $this->refuseIf($amount < 1 || floor($amount) !== $amount, 'M-Pesa needs a whole shilling amount.');
            $this->refuseIf(SubscriptionPayment::where('invoice_id', $invoice->id)->where('status', 'pending')->exists(),
                'A payment is already pending. Verify it first.');

            return SubscriptionPayment::create([
                'invoice_id' => $invoice->id, 'phone' => $phone, 'amount' => $invoice->amount, 'status' => 'pending',
            ]);
        });

        try {
            $id = $this->daraja->push($phone, (int) $payment->amount, $invoice->number, 'Subscription', self::CALLBACK_PATH);
        } catch (Throwable $e) {
            report($e);
            $payment->update(['status' => 'failed', 'result' => 'Request not accepted']);
            $this->refuseIf(true, 'Could not reach M-Pesa. Check the settings and try again.');
        }
        $payment->update(['checkout_request_id' => $id]);

        return $payment;
    }

    /** Callbacks are unsigned, so only an STK Query decides the outcome. Runs inside the payment's tenant. */
    public function verify(SubscriptionPayment $payment, ?string $receipt = null): SubscriptionPayment
    {
        if ($payment->status === 'pending' && $payment->checkout_request_id
            && $answer = $this->daraja->query($payment->checkout_request_id)) {
            DB::transaction(function () use ($payment, $answer, $receipt) {
                // Only the first caller moves it out of "pending".
                $first = SubscriptionPayment::whereKey($payment->id)->where('status', 'pending')->update([
                    'status' => $answer['ok'] ? 'success' : 'failed',
                    'result' => substr($answer['text'], 0, 255),
                ]);
                if ($first && $answer['ok']) {
                    $this->settle($payment, $receipt);
                }
            });
        }

        return $payment->refresh();
    }

    /** For callers with no signed-in business (the Safaricom callback, the scheduler). */
    public function verifyAsTenant(SubscriptionPayment $payment, ?string $receipt = null): SubscriptionPayment
    {
        Tenant::set($payment->business_id);
        try {
            return $this->verify($payment, $receipt);
        } finally {
            Tenant::forget();
        }
    }

    public function handleCallback(array $payload): void
    {
        $callback = data_get($payload, 'Body.stkCallback', []);
        $checkoutId = (string) data_get($callback, 'CheckoutRequestID', '');
        if ($checkoutId === '') {
            return;
        }

        DB::table('payment_callbacks')->insert([
            'checkout_request_id' => $checkoutId, 'payload' => json_encode($payload),
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $payment = SubscriptionPayment::withoutGlobalScopes()->where('checkout_request_id', $checkoutId)->first();
        if (! $payment) {
            return;   // an ordinary customer payment, or noise
        }

        $items = collect(data_get($callback, 'CallbackMetadata.Item', []))->pluck('Value', 'Name');
        $receipt = $items['MpesaReceiptNumber'] ?? null;
        // The callback is unsigned: only trust its receipt if the amount it reports is the amount we asked for.
        if ((float) ($items['Amount'] ?? 0) !== (float) $payment->amount) {
            $receipt = null;
        }

        $this->verifyAsTenant($payment, is_string($receipt) ? $receipt : null);
    }

    private function settle(SubscriptionPayment $payment, ?string $receipt): void
    {
        $ref = ($receipt !== null && preg_match('/^[A-Z0-9]{10}$/', $receipt)) ? $receipt : null;
        if ($ref && SubscriptionPayment::withoutGlobalScopes()->where('receipt', $ref)->exists()) {
            $ref = null;   // receipts are unique; never let a repeat break a real payment
        }
        if ($ref) {
            SubscriptionPayment::whereKey($payment->id)->update(['receipt' => $ref]);
        }

        $marked = SubscriptionInvoice::whereKey($payment->invoice_id)->whereNull('paid_at')
            ->update(['paid_at' => now(), 'reference' => $ref ?? 'SP-'.$payment->id]);

        // Paying paid_at is what lifts the overdue restriction: SubscriptionService::isRestricted() looks at unpaid invoices.
        Audit::log($marked ? 'subscription.paid' : 'subscription.duplicate_payment', 'invoice', $payment->invoice_id,
            ['amount' => (string) $payment->amount, 'payment_id' => $payment->id], $payment->business_id);
    }

    private function refuseIf(bool $condition, string $message): void
    {
        if ($condition) {
            throw ValidationException::withMessages(['payment' => $message]);
        }
    }
}
