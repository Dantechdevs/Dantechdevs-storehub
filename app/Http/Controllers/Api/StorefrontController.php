<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Inventory;
use App\Models\Product;
use App\Support\Tenant;
use Illuminate\Http\Request;

/** Public, read-only storefront. Never exposes cost prices, suppliers or other businesses. */
class StorefrontController
{
    public function show(string $slug)
    {
        $business = $this->open($slug);

        return ['data' => [
            'name' => $business->name, 'slug' => $business->slug, 'currency_code' => $business->currency_code,
            'description' => $business->description, 'logo_url' => $business->logo_url,
            'phone' => $business->phone, 'email' => $business->email, 'address' => $business->address,
            'latitude' => $business->latitude, 'longitude' => $business->longitude,
            // Listed one by one, so a private setting added later is not published by accident.
            'settings' => (object) array_intersect_key($business->settings ?? [],
                array_flip(['brand_colour', 'whatsapp', 'instagram', 'facebook', 'hours'])),
        ]];
    }

    public function products(Request $request, string $slug)
    {
        $business = $this->open($slug);
        $search = trim((string) $request->query('search', ''));

        Tenant::set($business->id);
        try {
            return Product::query()
                ->addSelect(['id', 'name', 'description', 'selling_price'])
                ->addSelect(['stock' => Inventory::query()->selectRaw('COALESCE(SUM(quantity), 0)')
                    ->whereColumn('product_id', 'products.id')])
                ->when($search !== '', fn ($q) => $q->where('name', 'like', '%'.addcslashes($search, '%_\\').'%'))
                ->orderBy('name')
                ->paginate(12)
                ->through(fn ($p) => [
                    'id' => $p->id, 'name' => $p->name, 'description' => $p->description,
                    'price' => $p->selling_price, 'in_stock' => (int) $p->stock > 0,
                ]);
        } finally {
            Tenant::forget();
        }
    }

    private function open(string $slug): Business
    {
        return Business::where('slug', $slug)->where('status', 'active')->firstOrFail();
    }
}
