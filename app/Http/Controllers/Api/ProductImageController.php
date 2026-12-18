<?php
namespace App\Http\Controllers\Api;

use App\Models\Product;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** One photo per product, kept in a folder per business. */
class ProductImageController
{
    public function store(Request $request, int $id)
    {
        $this->authorizeStaff($request);
        // SVG is left out on purpose: it can carry scripts.
        $request->validate(['image' => 'required|file|mimes:png,jpg,jpeg,webp|max:2048']);

        $product = Product::findOrFail($id);   // scoped to this business, so another shop's id is a 404
        $folder = 'products/'.Tenant::id();
        $path = $request->file('image')->store($folder, 'public');
        abort_if($path === false, 500, 'The photo could not be saved.');

        $this->forget($product);
        $product->forceFill(['image_url' => Storage::disk('public')->url($path)])->save();
        Audit::log('product.image', 'product', $product->id);

        return ['data' => $product->fresh()];
    }

    public function destroy(Request $request, int $id)
    {
        $this->authorizeStaff($request);
        $product = Product::findOrFail($id);
        $this->forget($product);
        $product->forceFill(['image_url' => null])->save();
        Audit::log('product.image_removed', 'product', $product->id);

        return ['data' => $product->fresh()];
    }

    private function authorizeStaff(Request $request): void
    {
        abort_unless(in_array($request->attributes->get('role'), ['owner', 'manager', 'inventory']), 403);
    }

    private function forget(Product $product): void
    {
        if ($product->image_url) {
            $file = 'products/'.Tenant::id().'/'.basename(parse_url($product->image_url, PHP_URL_PATH));
            Storage::disk('public')->delete($file);
        }
    }
}
