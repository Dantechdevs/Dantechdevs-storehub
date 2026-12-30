<?php
namespace App\Http\Controllers\Api;

use App\Models\Supplier;
use App\Support\Permissions;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Who the business buys from. Hidden from selling roles, as it sits with cost prices. */
class SupplierController
{
    public function index(Request $request)
    {
        Permissions::authorize($request, 'costs.view');
        $request->validate(['search' => 'nullable|string|max:100']);

        return Supplier::query()
            ->when($request->query('search'), fn ($q, $s) => $q->where('name', 'like', '%'.$s.'%'))
            ->orderBy('name')->paginate(20);
    }

    public function store(Request $request)
    {
        Permissions::authorize($request, 'stock.manage');

        return response()->json(['data' => Supplier::create($this->rules($request))], 201);
    }

    public function update(Request $request, string $id)
    {
        Permissions::authorize($request, 'stock.manage');
        $supplier = Supplier::findOrFail($id);
        $supplier->update($this->rules($request, $supplier));

        return ['data' => $supplier];
    }

    public function destroy(Request $request, string $id)
    {
        Permissions::authorize($request, 'stock.manage');
        Supplier::findOrFail($id)->delete();

        return response()->noContent();
    }

    private function rules(Request $request, ?Supplier $supplier = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120',
                Rule::unique('suppliers')->where('business_id', Tenant::id())->ignore($supplier)],
            'phone' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:150',
            'address' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:500',
        ]);
    }
}
