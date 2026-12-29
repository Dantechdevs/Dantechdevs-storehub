<?php
namespace App\Services;

use App\Models\Business;
use App\Models\Cart;
use App\Models\Customer;
use App\Models\CustomerAddress;
use App\Models\Location;
use App\Models\Order;
use App\Models\PaymentAccount;
use App\Support\Audit;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Guest checkout. Every method runs inside the store's tenant (see StoreContext). */
class StorefrontCheckoutService
{
    /** M-Pesa only moves Kenyan shillings. */
    private const PAYABLE_CURRENCIES = ['KES'];

    public function __construct(
        private OrderService $orders,
        private PaymentService $payments,
        private SubscriptionService $subscriptions,
    ) {}

    /**
     * Returns ['order' => Order, 'created' => bool, 'payment_error' => ?string].
     * $data holds an already-normalised phone (254XXXXXXXXX). Prices always come from the products table.
     */
    public function checkout(Cart $cart, Business $business, array $data): array
    {
        // Repeating a finished checkout (a lost response, a double tap) returns the same order and charges nothing.
        if ($cart->status === 'converted') {
            return ['order' => Order::where('cart_id', $cart->id)->firstOrFail(), 'created' => false, 'payment_error' => null];
        }

        $lines = $cart->items()->get(['product_id', 'quantity']);
        $this->refuseIf($lines->isEmpty(), 'cart', 'Your cart is empty.');
        $this->refuseIf(! in_array($business->currency_code, self::PAYABLE_CURRENCIES, true), 'store', 'This store cannot take M-Pesa payments yet.');
        abort_if($this->subscriptions->isRestricted(), 403, 'This store is not taking orders right now.');

        // Refused before an order exists, so no stock is held for a shop that cannot be paid.
        $this->refuseIf(! PaymentAccount::active(), 'store', 'This store cannot take M-Pesa payments yet.');

        $location = Location::orderBy('id')->first();
        $actor = DB::table('business_users')->where('business_id', $business->id)->where('role', 'owner')->value('user_id');
        $this->refuseIf(! $location || ! $actor, 'store', 'This store is not ready for orders yet.');

        $customer = $this->customer($data['name'], $data['phone'], $data['email'] ?? null);
        $this->rememberAddress($customer, $data);

        $order = DB::transaction(function () use ($cart, $lines, $location, $actor, $customer, $data) {
            $order = $this->orders->create([
                'customer_id' => $customer->id,
                'location_id' => $location->id,
                'delivery_address' => $this->delivery($data),
                'coupon_code' => $data['coupon_code'] ?? null,
                'items' => $lines->map(fn ($l) => ['product_id' => $l->product_id, 'quantity' => $l->quantity])->all(),
            ], 'cart-'.$cart->id, (int) $actor);

            Order::whereKey($order->id)->update(['source' => 'storefront', 'cart_id' => $cart->id]);
            Cart::whereKey($cart->id)->update(['status' => 'converted']);

            return $order;
        });

        Audit::log('storefront.checkout', 'order', $order->id,
            ['order_number' => $order->order_number, 'total' => (string) $order->total], $business->id);

        // The order now holds its stock. If M-Pesa cannot be reached the shopper can retry from the order page.
        $error = null;
        try {
            $this->payments->start($order->id, $data['phone']);
        } catch (ValidationException $e) {
            $error = collect($e->errors())->flatten()->first();
        }

        return ['order' => $order->refresh(), 'created' => true, 'payment_error' => $error];
    }

    /** Only orders created from this shopper's own cart can be found. */
    public function findOrder(Cart $cart, string $orderNumber): Order
    {
        return Order::where('cart_id', $cart->id)->where('order_number', $orderNumber)->firstOrFail();
    }

    /** What a shopper may see: no internal ids, cost prices or idempotency keys. */
    public function present(Order $order): array
    {
        $order->loadMissing('items');
        $payment = $order->payments()->latest('id')->first();

        return [
            'order_number' => $order->order_number,
            'status' => $order->status,
            'payment_status' => $order->payment_status,
            'subtotal' => $order->subtotal,
            'discount_total' => $order->discount_total,
            'coupon_code' => $order->coupon_code,
            'total' => $order->total,
            'currency_code' => $order->currency_code,
            'delivery_address' => $order->delivery_address,
            'created_at' => $order->created_at,
            'items' => $order->items->map(fn ($i) => [
                'name' => $i->name, 'quantity' => $i->quantity, 'unit_price' => $i->unit_price, 'line_total' => $i->line_total,
            ])->all(),
            'payment' => $payment ? ['status' => $payment->status, 'result' => $payment->result, 'amount' => $payment->amount] : null,
        ];
    }

    /** Finds the shopper by phone (any common spelling) so staff-entered customers are not duplicated. */
    private function customer(string $name, string $phone, ?string $email): Customer
    {
        $variants = [$phone, '+'.$phone, '0'.substr($phone, 3)];

        if ($found = Customer::whereIn('phone', $variants)->first()) {
            return $found;   // a stranger typing a known number never renames or edits the customer
        }

        try {
            return Customer::create(['name' => $name, 'phone' => $phone, 'email' => $email]);
        } catch (UniqueConstraintViolationException) {
            return Customer::whereIn('phone', $variants)->firstOrFail();
        }
    }

    private function rememberAddress(Customer $customer, array $data): void
    {
        CustomerAddress::firstOrCreate(
            ['customer_id' => $customer->id, 'address_line' => $data['address_line'],
                'town' => $data['town'] ?? null, 'county' => $data['county'] ?? null],
            ['notes' => $data['notes'] ?? null, 'is_default' => ! CustomerAddress::where('customer_id', $customer->id)->exists()],
        );
    }

    private function delivery(array $data): string
    {
        $text = implode(', ', array_filter([$data['address_line'], $data['town'] ?? null, $data['county'] ?? null]));
        if (! empty($data['notes'])) {
            $text .= ' ('.$data['notes'].')';
        }

        return mb_substr($text, 0, 255);
    }

    private function refuseIf(bool $condition, string $field, string $message): void
    {
        if ($condition) {
            throw ValidationException::withMessages([$field => $message]);
        }
    }
}
