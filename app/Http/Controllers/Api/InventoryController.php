<?php
namespace App\Http\Controllers\Api;

use App\Support\Permissions;
use App\Models\Inventory;
use App\Models\Location;
use App\Models\StockMovement;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Http\Request;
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
            fn ($q) => $q->whereColumn('quantity', '<=', 'reorder_level'))->orderBy('id')->paginate(20);
    }

    public function receive(Request $request, StockService $stock)
    {
        return $this->change($request, $stock, 'receipt', ['required', 'integer', 'min:1', 'max:1000000'], 'nullable');
    }

    public function adjust(Request $request, StockService $stock)
    {
        return $this->change($request, $stock, 'adjustment', ['required', 'integer', 'not_in:0', 'between:-1000000,1000000'], 'required');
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

        return ['data' => $stock->move($data['location_id'], $data['product_id'], (int) $data['quantity'],
            $type, $request->user()->id, $data['note'] ?? null)];
    }

    private function authorizeWrite(Request $request): void
    {
        Permissions::authorize($request, 'stock.manage');
    }
}
