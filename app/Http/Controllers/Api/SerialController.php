<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\{Customer, Document, Inventory, Order, OrderItem, Product, ProductSerial};
use App\Support\{Permissions, Tenant};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SerialController extends Controller
{
    /** Unsold units, for the till. */
    public function available(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');

        return ['data' => ProductSerial::unsold()->orderBy('serial')->get(['id', 'product_id', 'serial'])];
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
        $unsold = ProductSerial::where('product_id', $product->id)->unsold()->count();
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

    /** Removes a mistyped number. A sold unit keeps its record, and the stock count is not changed. */
    public function destroy(Request $request, string $id)
    {
        Permissions::authorize($request, 'settings.manage');
        ProductSerial::unsold()->whereKey($id)->firstOrFail()->delete();

        return response()->noContent();
    }

    /** Online and invoice sales that still need a serial. */
    public function pending(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');

        return ['data' => $this->waiting()];
    }

    public function assign(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');
        $data = $request->validate([
            'type' => 'required|in:order,invoice',
            'id' => 'required|integer',
            'product_id' => 'required|integer',
            'serial_ids' => 'required|array|min:1',
            'serial_ids.*' => 'integer|distinct',
        ]);

        DB::transaction(function () use ($data) {
            $sale = $this->waiting()->first(fn ($w) => $w['type'] === $data['type']
                && $w['id'] === (int) $data['id'] && $w['product_id'] === (int) $data['product_id']);
            abort_unless($sale && count($data['serial_ids']) <= $sale['needed'], 422, 'This sale does not need that many serials.');
            $months = Product::findOrFail($sale['product_id'])->warranty_months;
            $claimed = ProductSerial::unsold()->where('product_id', $sale['product_id'])->whereIn('id', $data['serial_ids'])->update([
                $sale['type'] === 'order' ? 'order_item_id' : 'document_id' => $sale['line_id'],
                'warranty_ends_on' => $months ? \Carbon\Carbon::parse($sale['sold_on'])->addMonthsNoOverflow($months)->toDateString() : null,
            ]);
            abort_unless($claimed === count($data['serial_ids']), 422, 'A chosen serial is no longer available.');
        });

        return ['data' => ['assigned' => count($data['serial_ids'])]];
    }

    /** Only sales made after a product's first serial was recorded are counted. */
    private function waiting()
    {
        $since = ProductSerial::selectRaw('product_id, min(created_at) as first')->groupBy('product_id')->pluck('first', 'product_id');
        $rows = collect();
        $add = function (string $type, int $id, int $line, string $number, int $product, int $needed, $at) use ($rows) {
            if ($needed > 0) {
                $rows->push(['type' => $type, 'id' => $id, 'line_id' => $line, 'number' => $number, 'product_id' => $product,
                    'product' => Product::find($product)?->name, 'needed' => $needed, 'sold_on' => $at->toDateString()]);
            }
        };

        foreach ($since as $product => $first) {
            foreach (OrderItem::where('product_id', $product)->where('created_at', '>=', $first)->get() as $item) {
                $order = Order::where('status', '!=', 'cancelled')->find($item->order_id);
                if ($order) {
                    $add('order', $order->id, $item->id, $order->order_number, $product,
                        $item->quantity - ProductSerial::where('order_item_id', $item->id)->count(), $order->created_at);
                }
            }
        }
        foreach (Document::where('type', 'invoice')->where('status', '!=', 'cancelled')->where('created_at', '>=', $since->min() ?? now())->get() as $invoice) {
            foreach (collect($invoice->items)->whereNotNull('product_id')->groupBy('product_id') as $product => $lines) {
                $first = $since[$product] ?? null;
                if ($first && $invoice->created_at >= $first) {
                    $add('invoice', $invoice->id, $invoice->id, $invoice->number, (int) $product,
                        (int) $lines->sum('quantity') - ProductSerial::where('document_id', $invoice->id)->where('product_id', $product)->count(), $invoice->created_at);
                }
            }
        }

        return $rows;
    }

    public function lookup(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');
        $serial = strtoupper(trim((string) $request->query('serial')));
        $unit = ProductSerial::where('serial', $serial)->first();
        abort_unless($unit, 404, 'No unit with that serial or IMEI.');
        $item = $unit->order_item_id ? OrderItem::find($unit->order_item_id) : null;
        $order = $item ? Order::find($item->order_id) : null;

        $invoice = $unit->document_id ? Document::find($unit->document_id) : null;

        return ['data' => [
            'serial' => $unit->serial,
            'product' => Product::find($unit->product_id)?->name,
            'order_number' => $order?->order_number ?? $invoice?->number,
            'sold_on' => ($order ?? $invoice)?->created_at->toDateString(),
            'customer' => $order?->customer_id ? Customer::find($order->customer_id)?->name : $invoice?->customer_name,
            'warranty_ends_on' => $unit->warranty_ends_on,
            'covered' => $unit->warranty_ends_on !== null && $unit->warranty_ends_on >= now()->toDateString(),
        ]];
    }
}
