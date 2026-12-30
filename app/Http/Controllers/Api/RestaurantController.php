<?php
namespace App\Http\Controllers\Api;

use App\Models\Order;
use App\Models\RestaurantTable;
use App\Support\Permissions;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Restaurant tables and the kitchen queue. A table is "occupied" while it has an order that is still pending
 * (not completed or cancelled), so a table with several rounds of orders shows them all.
 */
class RestaurantController
{
    /** The order a kitchen order moves through; it can only go forward, one step at a time. */
    private const STEPS = ['new', 'preparing', 'ready', 'served'];

    public function tables(Request $request)
    {
        Permissions::authorize($request, 'orders.view');

        $open = Order::with(['items:id,order_id,name,quantity', 'payments'])->whereNotNull('table_id')->where('status', 'pending')
            ->orderBy('id')->get()->groupBy('table_id');

        $tables = RestaurantTable::orderBy('name')->get()->map(function (RestaurantTable $t) use ($open) {
            $orders = $open->get($t->id, collect());

            return [
                'id' => $t->id, 'name' => $t->name, 'seats' => $t->seats,
                'occupied' => $orders->isNotEmpty(),
                'amount_due' => number_format($orders->where('payment_status', 'unpaid')->sum('total'), 2, '.', ''),
                'orders' => $orders->map(fn (Order $o) => $this->present($o))->values(),
            ];
        });

        return ['data' => $tables];
    }

    public function storeTable(Request $request)
    {
        Permissions::authorize($request, 'settings.manage');

        return response()->json(['data' => RestaurantTable::create($this->rules($request))], 201);
    }

    public function updateTable(Request $request, string $id)
    {
        Permissions::authorize($request, 'settings.manage');
        $table = RestaurantTable::findOrFail($id);
        $table->update($this->rules($request, $table));

        return ['data' => $table];
    }

    public function destroyTable(Request $request, string $id)
    {
        Permissions::authorize($request, 'settings.manage');
        $table = RestaurantTable::findOrFail($id);
        abort_if(Order::where('table_id', $table->id)->where('status', 'pending')->exists(), 422,
            'This table has an open order. Close or cancel it first.');

        // Past orders keep their sale but lose the table.
        Order::where('table_id', $table->id)->update(['table_id' => null]);
        $table->delete();

        return response()->noContent();
    }

    /** Orders the kitchen still has to deal with, oldest first. */
    public function kitchen(Request $request)
    {
        Permissions::authorize($request, 'orders.view');

        $names = RestaurantTable::pluck('name', 'id');
        $orders = Order::with('items:id,order_id,name,quantity')->where('status', 'pending')
            ->whereIn('kitchen_status', ['new', 'preparing', 'ready'])->orderBy('id')->get();

        return ['data' => $orders->map(fn (Order $o) => $this->present($o) + ['table' => $names[$o->table_id] ?? null])->values()];
    }

    public function advance(Request $request, string $id)
    {
        Permissions::authorize($request, 'sales.manage');
        $to = $request->validate(['status' => ['required', Rule::in(array_slice(self::STEPS, 1))]])['status'];

        $order = Order::whereNotNull('kitchen_status')->findOrFail($id);
        abort_if($order->status !== 'pending', 422, 'This order is no longer open.');
        $from = $order->kitchen_status;
        abort_unless(array_search($to, self::STEPS, true) === array_search($from, self::STEPS, true) + 1, 422,
            "A $from order cannot go to $to.");

        // Only one request can make this move, so two screens tapping together cannot skip a step.
        $moved = Order::whereKey($order->id)->where('kitchen_status', $from)->where('status', 'pending')->update(['kitchen_status' => $to]);
        abort_if($moved === 0, 422, 'This order was just changed on another screen.');

        return ['data' => $this->present($order->refresh()->load('items:id,order_id,name,quantity'))];
    }

    /** Kitchen staff see what to cook, never prices or costs. */
    private function present(Order $o): array
    {
        return [
            'id' => $o->id, 'order_number' => $o->order_number, 'table_id' => $o->table_id,
            'kitchen_status' => $o->kitchen_status, 'kitchen_note' => $o->kitchen_note,
            'payment_status' => $o->payment_status, 'total' => $o->total, 'created_at' => $o->created_at,
            // Lets the screen offer "check payment" for an M-Pesa prompt that is still waiting for the PIN.
            'pending_payment_id' => $o->relationLoaded('payments') ? $o->payments->where('status', 'pending')->last()?->id : null,
            'items' => $o->items->map(fn ($i) => ['name' => $i->name, 'quantity' => $i->quantity])->values(),
        ];
    }

    private function rules(Request $request, ?RestaurantTable $table = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:40',
                Rule::unique('restaurant_tables')->where('business_id', Tenant::id())->ignore($table)],
            'seats' => 'required|integer|min:1|max:100',
        ]);
    }
}
