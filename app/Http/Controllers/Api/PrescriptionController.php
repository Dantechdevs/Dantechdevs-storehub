<?php
namespace App\Http\Controllers\Api;

use App\Models\Order;
use App\Models\Product;
use App\Support\Audit;
use App\Support\Permissions;
use Illuminate\Http\Request;

/** Which medicines need a prescription, and the register of sales made against one. */
class PrescriptionController
{
    public function register(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');

        return ['data' => Order::with('items')->whereNotNull('prescription_ref')->where('status', '!=', 'cancelled')
            ->latest('id')->limit(100)->get()->map(fn (Order $o) => [
                'order_number' => $o->order_number, 'sold_on' => $o->created_at->timezone('Africa/Nairobi')->format('Y-m-d H:i'),
                'reference' => $o->prescription_ref,
                'items' => $o->items->map(fn ($i) => $i->quantity.' × '.$i->name)->join(', '),
            ])->values()];
    }

    /** Applies to the product and all its other sizes. */
    public function mark(Request $request, string $id)
    {
        Permissions::authorize($request, 'catalog.manage');
        $flag = $request->validate(['prescription_only' => 'required|boolean'])['prescription_only'];
        $product = Product::findOrFail($id);
        $root = $product->variant_of ?? $product->id;
        Product::where(fn ($q) => $q->where('id', $root)->orWhere('variant_of', $root))->update(['prescription_only' => $flag]);
        Audit::log('product.prescription', 'product', $product->id, ['prescription_only' => (bool) $flag]);

        return ['data' => ['id' => $product->id, 'prescription_only' => (bool) $flag]];
    }
}
