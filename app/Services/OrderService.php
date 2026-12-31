<?php
namespace App\Services;

use App\Models\Business;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\ProductSerial;
use App\Support\Tenant;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(private StockService $stock, private CouponService $coupons) {}

    /** A repeated idempotency key returns the first order and takes no more stock. */
    public function create(array $data, string $key, int $userId): Order
    {
        if ($existing = Order::where('idempotency_key', $key)->first()) {
            return $existing->load('items');
        }

        try {
            return DB::transaction(function () use ($data, $key, $userId) {
                $order = Order::create([
                    'customer_id' => $data['customer_id'] ?? null,
                    'location_id' => $data['location_id'],
                    'delivery_address' => $data['delivery_address'] ?? null,
                    'order_number' => 'ORD-'.Str::upper(Str::random(10)),
                    'idempotency_key' => $key,
                    'currency_code' => Business::findOrFail(Tenant::id())->currency_code,
                ]);

                $cents = 0;
                // Fixed product order avoids deadlocks between two large orders.
                foreach (collect($data['items'])->sortBy('product_id') as $item) {
                    $product = Product::findOrFail($item['product_id']);
                    // Only a till sale can carry a reference, so the online store can never sell these.
                    if ($product->prescription_only) {
                        $ref = trim((string) ($data['prescription_ref'] ?? ''));
                        if ($ref === '') {
                            throw ValidationException::withMessages(['items' => "{$product->name} needs a prescription. Buy it at the pharmacy."]);
                        }
                        $order->forceFill(['prescription_ref' => $ref])->save();
                    }
                    $line = (int) round($product->selling_price * 100) * $item['quantity'];
                    $this->stock->move($order->location_id, $product->id, -$item['quantity'],
                        'sale', $userId, $order->order_number);
                    $row = $order->items()->create([
                        'product_id' => $product->id, 'name' => $product->name,
                        'unit_price' => $product->selling_price, 'cost_price' => $product->cost_price, 'quantity' => $item['quantity'],
                        'line_total' => number_format($line / 100, 2, '.', ''),
                    ]);
                    if (! empty($item['serial_ids'])) {
                        // Only unsold units of this product can be claimed, so two tills cannot sell the same one.
                        $claimed = ProductSerial::whereIn('id', $item['serial_ids'])->where('product_id', $product->id)
                            ->unsold()->update([
                                'order_item_id' => $row->id,
                                'warranty_ends_on' => $product->warranty_months
                                    ? now()->addMonthsNoOverflow($product->warranty_months)->toDateString() : null,
                            ]);
                        if ($claimed !== count($item['serial_ids']) || $claimed !== (int) $item['quantity']) {
                            throw ValidationException::withMessages(['items' => 'A chosen serial is no longer available.']);
                        }
                    }
                    $cents += $line;
                }

                // The discount is always worked out here, never taken from the client.
                $discount = 0;
                $code = null;
                if (! empty($data['coupon_code'])) {
                    [$code, $discount] = $this->coupons->redeem($data['coupon_code'], $cents, $order->id);
                }

                $order->update([
                    'subtotal' => $this->money($cents),
                    'discount_total' => $this->money($discount),
                    'coupon_code' => $code,
                    'total' => $this->money($cents - $discount),
                ]);
                $this->log($order->id, 'pending', $userId);

                return $order->refresh()->load('items');
            });
        } catch (UniqueConstraintViolationException $e) {
            return Order::where('idempotency_key', $key)->firstOrFail()->load('items');
        }
    }

    public function changeStatus(int $id, string $to, int $userId): Order
    {
        return DB::transaction(function () use ($id, $to, $userId) {
            $order = Order::with('items')->findOrFail($id);

            // Only one request can move an order out of "pending".
            $query = Order::whereKey($id)->where('status', 'pending');
            if ($to === 'cancelled') {
                $query->where('payment_status', 'unpaid')
                    ->whereDoesntHave('payments', fn ($p) => $p->where('status', 'pending'));
            }
            if (! $query->update(['status' => $to])) {
                throw ValidationException::withMessages(['status' => 'This order can no longer be changed.']);
            }

            if ($to === 'cancelled') {
                foreach ($order->items->whereNotNull('product_id')->sortBy('product_id') as $item) {
                    $this->stock->move($order->location_id, $item->product_id, $item->quantity,
                        'return', $userId, $order->order_number);
                }
                $this->coupons->release($id);
                ProductSerial::whereIn('order_item_id', $order->items->pluck('id'))
                    ->update(['order_item_id' => null, 'warranty_ends_on' => null]);
            }
            $this->log($id, $to, $userId);

            return $order->refresh();
        });
    }

    private function money(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }

    private function log(int $orderId, string $status, int $userId): void
    {
        OrderStatusHistory::create(['order_id' => $orderId, 'status' => $status, 'user_id' => $userId]);
    }
}
