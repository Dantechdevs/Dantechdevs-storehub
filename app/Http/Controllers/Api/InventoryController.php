<?php
namespace App\Http\Controllers\Api;

use App\Support\Permissions;
use App\Models\Inventory;
use App\Models\Location;
use App\Models\StockBatch;
use App\Models\StockMovement;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class InventoryController
{
    public function locations(Request $request)
    {
        Permissions::authorize($request, 'stock.view');

        return Location::orderBy('name')->paginate(20);
    }

    public function storeLocation(Request $request)
    {
        $this->authorizeWrite($request);
        $data = $request->validate(['name' => ['required', 'string', 'max:100',
            Rule::unique('locations')->where('business_id', Tenant::id())]]);

        return response()->json(['data' => Location::create($data)], 201);
    }

    public function index(Request $request)
    {
        Permissions::authorize($request, 'stock.view');

        return Inventory::when($request->boolean('low_stock'),
            fn ($q) => $q->whereColumn('quantity', '<=', 'reorder_level'))->orderBy('id')->paginate(min(100, max(1, $request->integer('per_page', 20))));
    }

    public function receive(Request $request, StockService $stock)
    {
        return $this->change($request, $stock, 'receipt', ['required', 'integer', 'min:1', 'max:1000000'], 'nullable');
    }

    public function adjust(Request $request, StockService $stock)
    {
        return $this->change($request, $stock, 'adjustment', ['required', 'integer', 'not_in:0', 'between:-1000000,1000000'], 'required');
    }

    /** Batches still on hand, first to expire first. ?expiring=30 keeps those expired or due within 30 days. */
    public function batches(Request $request)
    {
        Permissions::authorize($request, 'stock.view');
        $request->validate(['expiring' => 'nullable|integer|min:0|max:3650']);
        $today = StockBatch::today();
        $seesSuppliers = Permissions::allows($request, 'costs.view');

        return StockBatch::query()
            ->join('inventories', 'inventories.id', '=', 'stock_batches.inventory_id')
            ->join('products', 'products.id', '=', 'inventories.product_id')
            ->join('locations', 'locations.id', '=', 'inventories.location_id')
            ->leftJoin('suppliers', 'suppliers.id', '=', 'stock_batches.supplier_id')
            ->where('stock_batches.quantity', '>', 0)
            ->when($request->filled('expiring'), fn ($q) => $q->where('expiry_date', '<=',
                Carbon::parse($today)->addDays((int) $request->query('expiring'))->toDateString()))
            ->select(['stock_batches.id', 'batch_number', 'expiry_date', 'stock_batches.quantity', 'received_quantity',
                'products.name as product', 'locations.name as location', 'suppliers.name as supplier'])
            ->orderByRaw('expiry_date IS NULL')->orderBy('expiry_date')->orderBy('stock_batches.id')
            ->paginate(20)
            ->through(function (StockBatch $batch) use ($today, $seesSuppliers) {
                $expiry = $batch->expiry_date ? substr($batch->expiry_date, 0, 10) : null;

                return [
                    ...$batch->only(['id', 'batch_number', 'quantity', 'received_quantity', 'product', 'location']),
                    'supplier' => $seesSuppliers ? $batch->supplier : null,
                    'expiry_date' => $expiry,
                    'days_left' => $expiry ? (int) Carbon::parse($today)->diffInDays(Carbon::parse($expiry)) : null,
                ];
            });
    }

    /** Removes what is left of a batch from stock, e.g. because it expired or was damaged. */
    public function writeOff(Request $request, int $id, StockService $stock)
    {
        $this->authorizeWrite($request);
        $data = $request->validate(['note' => 'required|string|max:255']);

        return DB::transaction(function () use ($request, $id, $stock, $data) {
            $batch = StockBatch::lockForUpdate()->findOrFail($id);
            abort_if($batch->quantity === 0, 409, 'Nothing is left in this batch.');
            $level = Inventory::findOrFail($batch->inventory_id);

            return ['data' => $stock->move($level->location_id, $level->product_id, -$batch->quantity,
                'adjustment', $request->user()->id, $data['note'], batchId: $batch->id)];
        });
    }

    public function reorderLevel(Request $request, int $id)
    {
        $this->authorizeWrite($request);
        $data = $request->validate(['reorder_level' => 'required|integer|min:0|max:1000000']);
        $inventory = Inventory::findOrFail($id);
        $inventory->update($data);

        return ['data' => $inventory];
    }

    public function movements(Request $request, int $id)
    {
        Permissions::authorize($request, 'stock.view');

        return StockMovement::where('inventory_id', Inventory::findOrFail($id)->id)->latest('id')->paginate(20);
    }

    private function change(Request $request, StockService $stock, string $type, array $quantity, string $note)
    {
        $this->authorizeWrite($request);
        $owned = fn (string $table) => Rule::exists($table, 'id')->where('business_id', Tenant::id());
        $data = $request->validate([
            'location_id' => ['required', 'integer', $owned('locations')],
            'product_id' => ['required', 'integer', $owned('products')],
            'quantity' => $quantity,
            'note' => [$note, 'string', 'max:255'],
        ]);

        // Delivery details are optional; without any of them the goods are just added to the count.
        $delivery = $type !== 'receipt' ? [] : array_filter($request->validate([
            'supplier_id' => ['nullable', 'integer', $owned('suppliers')],
            'batch_number' => 'nullable|string|max:60',
            'expiry_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:'.StockBatch::today()],
        ]));

        return ['data' => $stock->move($data['location_id'], $data['product_id'], (int) $data['quantity'],
            $type, $request->user()->id, $data['note'] ?? null, $delivery ?: null)];
    }

    private function authorizeWrite(Request $request): void
    {
        Permissions::authorize($request, 'stock.manage');
    }
}
