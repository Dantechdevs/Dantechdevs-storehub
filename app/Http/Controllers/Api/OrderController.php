<?php
namespace App\Http\Controllers\Api;

use App\Support\Permissions;
use App\Models\Customer;
use App\Models\Order;
use App\Services\OrderService;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController
{
    public function customers(Request $request)
    {
        Permissions::authorize($request, 'customers.view');

        return Customer::orderBy('name')->paginate(20);
    }

    public function storeCustomer(Request $request)
    {
        $this->authorizeSales($request);
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'phone' => ['required', 'string', 'max:20', 'regex:/^\+?[0-9]{9,15}$/',
                Rule::unique('customers')->where('business_id', Tenant::id())],
            'email' => 'nullable|email',
        ]);

        return response()->json(['data' => Customer::create($data)], 201);
    }

    public function index(Request $request)
    {
        Permissions::authorize($request, 'orders.view');

        return Order::latest('id')->paginate(20);
    }

    public function show(Request $request, int $id)
    {
        Permissions::authorize($request, 'orders.view');

        return ['data' => $this->withoutCosts($request, Order::with('items')->findOrFail($id))];
    }

    public function store(Request $request, OrderService $orders)
    {
        $this->authorizeSales($request);
        $owned = fn (string $table) => Rule::exists($table, 'id')->where('business_id', Tenant::id());
        $data = $request->validate([
            'location_id' => ['required', 'integer', $owned('locations')],
            'customer_id' => ['nullable', 'integer', $owned('customers')],
            'delivery_address' => 'nullable|string|max:255',
            'table_id' => ['nullable', 'integer', $owned('restaurant_tables')],
            'kitchen_note' => 'nullable|string|max:200',
            'coupon_code' => 'nullable|string|max:40',
            'items' => 'required|array|min:1|max:50',
            'items.*.product_id' => ['required', 'integer', 'distinct', $owned('products')],
            'items.*.quantity' => 'required|integer|min:1|max:10000',
            'items.*.serial_ids' => 'array',
            'prescription_ref' => 'nullable|string|max:120',
            'items.*.serial_ids.*' => 'integer|distinct',
        ]);
        // At the till, a product with recorded units must be sold by serial.
        foreach ($data['items'] as $item) {
            $unsold = \App\Models\ProductSerial::where('product_id', $item['product_id'])->unsold()->exists();
            abort_if($unsold && count($item['serial_ids'] ?? []) !== (int) $item['quantity']
                && ! \App\Models\Order::where('idempotency_key', (string) $request->header('Idempotency-Key'))->exists(),
                422, 'Pick a serial or IMEI for each unit.');
        }
        $key = (string) $request->header('Idempotency-Key');
        abort_if($key === '' || strlen($key) > 64, 422, 'An Idempotency-Key header (max 64) is required.');

        $order = $orders->create($data, $key, $request->user()->id);

        // A table means the order goes to the kitchen. A repeated key returns the first order and changes nothing.
        if ($order->wasRecentlyCreated && ! empty($data['table_id'])) {
            $order->update(['table_id' => $data['table_id'], 'kitchen_status' => 'new', 'kitchen_note' => $data['kitchen_note'] ?? null]);
        }

        return response()->json(['data' => $this->withoutCosts($request, $order)], $order->wasRecentlyCreated ? 201 : 200);
    }

    public function complete(Request $request, OrderService $orders, int $id)
    {
        $this->authorizeSales($request);

        return ['data' => $this->withoutCosts($request, $orders->changeStatus($id, 'completed', $request->user()->id))];
    }

    /** Records cash taken at the till. The order must still be pending and unpaid. */
    public function payCash(Request $request, int $id)
    {
        $this->authorizeSales($request);
        $paid = Order::whereKey($id)->where('status', 'pending')->where('payment_status', 'unpaid')
            ->whereDoesntHave('payments', fn ($p) => $p->where('status', 'pending'))
            ->update(['payment_status' => 'paid']);
        abort_if($paid === 0, 422, 'This order cannot be paid in cash.');
        Audit::log('order.pay_cash', 'order', $id, []);

        return ['data' => Order::findOrFail($id)];
    }

    public function cancel(Request $request, OrderService $orders, int $id)
    {
        $this->authorizeSales($request);
        $order = $orders->changeStatus($id, 'cancelled', $request->user()->id);
        Audit::log('order.cancel', 'order', $order->id, ['order_number' => $order->order_number]);

        return ['data' => $this->withoutCosts($request, $order)];
    }

    /** Cost prices are only for roles that may see them. */
    private function withoutCosts(Request $request, Order $order): Order
    {
        if ($order->relationLoaded('items') && ! Permissions::allows($request, 'costs.view')) {
            $order->items->each->makeHidden('cost_price');
        }

        return $order;
    }

    private function authorizeSales(Request $request): void
    {
        Permissions::authorize($request, 'sales.manage');
    }
}
