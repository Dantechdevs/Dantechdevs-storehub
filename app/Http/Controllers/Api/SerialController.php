<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\{Customer, Inventory, Order, OrderItem, Product, ProductSerial};
use App\Support\{Permissions, Tenant};
use Illuminate\Http\Request;

class SerialController extends Controller
{
    /** Unsold units, for the till. */
    public function available(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');

        return ['data' => ProductSerial::whereNull('order_item_id')->orderBy('serial')->get(['id', 'product_id', 'serial'])];
    }

    /** Records serials for stock already received, and the product's warranty. */
    public function store(Request $request)
    {
        Permissions::authorize($request, 'settings.manage');
        $data = $request->validate([
            'product_id' => 'required|integer',
            'warranty_months' => 'nullable|integer|min:0|max:120',
            'serials' => 'array|max:200',
            'serials.*' => 'required|string|max:64|distinct',
        ]);
        $product = Product::findOrFail($data['product_id']);
        $serials = array_map(fn ($s) => strtoupper(trim($s)), $data['serials'] ?? []);
        abort_if(ProductSerial::whereIn('serial', $serials)->exists(), 422, 'One of these serials is already recorded.');
        $unsold = ProductSerial::where('product_id', $product->id)->whereNull('order_item_id')->count();
        abort_if($serials && $unsold + count($serials) > Inventory::where('product_id', $product->id)->sum('quantity'),
            422, 'More serials than units in stock. Receive the stock in Inventory first.');

        if (array_key_exists('warranty_months', $data)) {
            $product->forceFill(['warranty_months' => $data['warranty_months']])->save();
        }
        foreach ($serials as $serial) {
            ProductSerial::create(['product_id' => $product->id, 'serial' => $serial]);
        }

        return ['data' => ['added' => count($serials)]];
    }

    public function lookup(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');
        $serial = strtoupper(trim((string) $request->query('serial')));
        $unit = ProductSerial::where('serial', $serial)->first();
        abort_unless($unit, 404, 'No unit with that serial or IMEI.');
        $item = $unit->order_item_id ? OrderItem::find($unit->order_item_id) : null;
        $order = $item ? Order::find($item->order_id) : null;

        return ['data' => [
            'serial' => $unit->serial,
            'product' => Product::find($unit->product_id)?->name,
            'order_number' => $order?->order_number,
            'sold_on' => $order?->created_at->toDateString(),
            'customer' => $order?->customer_id ? Customer::find($order->customer_id)?->name : null,
            'warranty_ends_on' => $unit->warranty_ends_on,
            'covered' => $unit->warranty_ends_on !== null && $unit->warranty_ends_on >= now()->toDateString(),
        ]];
    }
}
