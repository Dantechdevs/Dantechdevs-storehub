<?php
namespace App\Console\Commands;

use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Services\OrderService;
use App\Services\PaymentService;
use App\Support\Tenant;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

class ExpireStorefrontOrders extends Command
{
    protected $signature = 'storehub:expire-storefront-orders {--minutes=30}';
    protected $description = 'Cancel unpaid storefront orders so their stock goes back on sale, and clear abandoned carts';

    public function handle(OrderService $orders, PaymentService $payments): int
    {
        $stale = Order::withoutGlobalScope('business')
            ->where('source', 'storefront')->where('status', 'pending')->where('payment_status', 'unpaid')
            ->where('created_at', '<', now()->subMinutes(max(5, (int) $this->option('minutes'))))
            ->orderBy('id')->limit(200)->get();

        $cancelled = 0;
        foreach ($stale as $order) {
            $actor = DB::table('business_users')->where('business_id', $order->business_id)->where('role', 'owner')->value('user_id');
            if (! $actor) {
                continue;
            }

            Tenant::set($order->business_id);
            try {
                // Settle anything M-Pesa already answered before giving the stock back.
                foreach (PaymentTransaction::where('order_id', $order->id)->where('status', 'pending')->get() as $payment) {
                    $payments->verify($payment);
                }
                if (Order::findOrFail($order->id)->payment_status === 'unpaid') {
                    $orders->changeStatus($order->id, 'cancelled', (int) $actor);
                    $cancelled++;
                }
            } catch (ValidationException) {
                // A payment is still waiting for M-Pesa's answer. The next run tries again.
            } catch (Throwable $e) {
                report($e);
            } finally {
                Tenant::forget();
            }
        }

        $expired = DB::table('carts')->where('status', 'open')->where('expires_at', '<', now())->limit(1000)->pluck('id');
        if ($expired->isNotEmpty()) {
            DB::table('cart_items')->whereIn('cart_id', $expired)->delete();
            DB::table('carts')->whereIn('id', $expired)->delete();
        }

        $this->info("Cancelled {$cancelled} unpaid order(s); removed {$expired->count()} expired cart(s).");

        return self::SUCCESS;
    }
}
