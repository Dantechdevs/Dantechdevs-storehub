<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Cart;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Services\PaymentService;
use App\Services\StorefrontCheckoutService;
use App\Support\StoreContext;
use Illuminate\Http\Request;
use Throwable;

/** Public guest checkout. An order can only be seen or paid with the cart token that created it. */
class StorefrontCheckoutController
{
    public function checkout(Request $request, string $slug, StorefrontCheckoutService $service)
    {
        $this->cleanPhone($request);
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'phone' => ['required', 'regex:/^(\+?254|0)[17][0-9]{8}$/'],
            'email' => 'nullable|email|max:120',
            'address_line' => 'required|string|max:200',
            'town' => 'nullable|string|max:100',
            'county' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:200',
            'coupon_code' => 'nullable|string|max:40',
        ]);
        $data['phone'] = $this->normalise($data['phone']);

        return StoreContext::run($slug, function (Business $business) use ($request, $service, $data) {
            $result = $service->checkout($this->cart($request), $business, $data);

            $message = match (true) {
                ! $result['created'] => 'This order was already placed.',
                $result['payment_error'] !== null => 'Order placed, but the payment could not start. Please try again.',
                default => 'Check your phone and enter your M-Pesa PIN.',
            };

            return response()->json(['data' => [
                'order' => $service->present($result['order']),
                'payment_error' => $result['payment_error'],
                'message' => $message,
            ]], $result['created'] ? 201 : 200);
        });
    }

    public function status(Request $request, string $slug, string $orderNumber, StorefrontCheckoutService $service)
    {
        return StoreContext::run($slug, fn () => ['data' => $service->present($this->order($request, $service, $orderNumber))]);
    }

    /** "I have paid" button: asks M-Pesa directly. The server never trusts the shopper's word. */
    public function verify(Request $request, string $slug, string $orderNumber, StorefrontCheckoutService $service, PaymentService $payments)
    {
        return StoreContext::run($slug, function () use ($request, $orderNumber, $service, $payments) {
            $order = $this->order($request, $service, $orderNumber);

            $pending = PaymentTransaction::where('order_id', $order->id)->where('status', 'pending')->latest('id')->first();
            if ($pending) {
                try {
                    $payments->verify($pending);
                } catch (Throwable $e) {
                    report($e);   // M-Pesa unreachable: the order simply stays as it is
                }
            }

            return ['data' => $service->present($order->refresh())];
        });
    }

    /** Try again after a failed or cancelled prompt. */
    public function pay(Request $request, string $slug, string $orderNumber, StorefrontCheckoutService $service, PaymentService $payments)
    {
        $this->cleanPhone($request);
        $phone = $this->normalise($request->validate([
            'phone' => ['required', 'regex:/^(\+?254|0)[17][0-9]{8}$/'],
        ])['phone']);

        return StoreContext::run($slug, function () use ($request, $orderNumber, $service, $payments, $phone) {
            $order = $this->order($request, $service, $orderNumber);
            $payments->start($order->id, $phone);   // refuses paid, cancelled or already-pending orders with a 422

            return response()->json([
                'data' => $service->present($order->refresh()),
                'message' => 'Check your phone and enter your M-Pesa PIN.',
            ], 202);
        });
    }

    private function order(Request $request, StorefrontCheckoutService $service, string $orderNumber): Order
    {
        return $service->findOrder($this->cart($request), $orderNumber);
    }

    private function cart(Request $request): Cart
    {
        return Cart::fromToken($request->header('X-Cart-Token')) ?? abort(404, 'Cart not found.');
    }

    /** People type "0712 345 678"; accept it. */
    private function cleanPhone(Request $request): void
    {
        $request->merge(['phone' => preg_replace('/[\s\-()]/', '', (string) $request->input('phone'))]);
    }

    /** 0712345678, +254712345678 and 254712345678 all become 254712345678. */
    private function normalise(string $phone): string
    {
        return '254'.substr(preg_replace('/\D/', '', $phone), -9);
    }
}
