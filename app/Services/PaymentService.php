<?php
namespace App\Services;

use App\Models\Order;
use App\Models\PaymentTransaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

class PaymentService
{
    public function __construct(private DarajaClient $daraja) {}

    public function start(int $orderId, string $phone): PaymentTransaction
    {
        $payment = DB::transaction(function () use ($orderId, $phone) {
            $order = Order::lockForUpdate()->findOrFail($orderId);
            $total = (float) $order->total;

            $this->refuseIf($order->status === 'cancelled' || $order->payment_status === 'paid', 'This order cannot be paid.');
            $this->refuseIf($order->payments()->where('status', 'pending')->exists(), 'A payment is already pending. Verify it first.');
            $this->refuseIf($total < 1 || floor($total) !== $total, 'M-Pesa needs a whole shilling amount.');

            return $order->payments()->create(['phone' => $phone, 'amount' => $order->total, 'status' => 'pending']);
        });

        try {
            $id = $this->daraja->push($phone, (int) $payment->amount, Order::findOrFail($orderId)->order_number);
        } catch (Throwable $e) {
            report($e);
            $payment->update(['status' => 'failed', 'result' => 'Request not accepted']);
            $this->refuseIf(true, 'Could not reach M-Pesa. Check the settings and try again.');
        }
        $payment->update(['checkout_request_id' => $id]);

        return $payment;
    }

    /** Callbacks are unsigned, so only an STK Query decides the outcome. */
    public function verify(PaymentTransaction $payment, ?string $receipt = null): PaymentTransaction
    {
        if ($payment->status === 'pending' && $payment->checkout_request_id
            && $answer = $this->daraja->query($payment->checkout_request_id)) {
            DB::transaction(function () use ($payment, $answer, $receipt) {
                // Only the first caller moves it out of "pending".
                $first = PaymentTransaction::whereKey($payment->id)->where('status', 'pending')->update([
                    'status' => $answer['ok'] ? 'success' : 'failed',
                    'result' => substr($answer['text'], 0, 255),
                    'receipt' => $answer['ok'] ? $receipt : null,
                ]);
                if ($first && $answer['ok']) {
                    Order::whereKey($payment->order_id)->update(['payment_status' => 'paid']);
                }
            });
        }

        return $payment->refresh();
    }

    private function refuseIf(bool $condition, string $message): void
    {
        if ($condition) {
            throw ValidationException::withMessages(['payment' => $message]);
        }
    }
}
