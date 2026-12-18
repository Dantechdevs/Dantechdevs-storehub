<?php
namespace App\Http\Controllers\Api;

use App\Models\Customer;
use App\Models\Order;
use App\Services\OrderService;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController
{
    public function customers()
    {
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

    public function index()
    {
        return Order::latest('id')->paginate(20);
    }

    public function show(int $id)
    {
        return ['data' => Order::with('items')->findOrFail($id)];
    }

    public function store(Request $request, OrderService $orders)
    {
        $this->authorizeSales($request);
        $owned = fn (string $table) => Rule::exists($table, 'id')->where('business_id', Tenant::id());
        $data = $request->validate([
            'location_id' => ['required', 'integer', $owned('locations')],
            'customer_id' => ['nullable', 'integer', $owned('customers')],
            'delivery_address' => 'nullable|string|max:255',
            'coupon_code' => 'nullable|string|max:40',
            'items' => 'required|array|min:1|max:50',
            'items.*.product_id' => ['required', 'integer', 'distinct', $owned('products')],
            'items.*.quantity' => 'required|integer|min:1|max:10000',
        ]);
        $key = (string) $request->header('Idempotency-Key');
        abort_if($key === '' || strlen($key) > 64, 422, 'An Idempotency-Key header (max 64) is required.');

        $order = $orders->create($data, $key, $request->user()->id);

        return response()->json(['data' => $order], $order->wasRecentlyCreated ? 201 : 200);
    }

    public function complete(Request $request, OrderService $orders, int $id)
    {
        $this->authorizeSales($request);

        return ['data' => $orders->changeStatus($id, 'completed', $request->user()->id)];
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

        return ['data' => $order];
    }

    /** "sales_attendant" is the role the Team page assigns; "sales" is kept for older accounts. */
    private function authorizeSales(Request $request): void
    {
        abort_unless(in_array($request->attributes->get('role'), ['owner', 'manager', 'sales', 'sales_attendant']), 403);
    }
}
