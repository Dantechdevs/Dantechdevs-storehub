<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Category;
use App\Models\Inventory;
use App\Models\StockBatch;
use App\Models\PaymentAccount;
use App\Models\Product;
use App\Support\Tenant;
use Illuminate\Http\Request;

/** Public, read-only storefront. Never exposes cost prices, suppliers or other businesses. */
class StorefrontController
{
    public function show(string $slug)
    {
        $business = $this->open($slug);

        Tenant::set($business->id);
        try {
            $mpesa = PaymentAccount::active() !== null;
        } finally {
            Tenant::forget();
        }

        return ['data' => [
            'mpesa_enabled' => $mpesa,
            'name' => $business->name, 'slug' => $business->slug, 'currency_code' => $business->currency_code,
            'description' => $business->description, 'logo_url' => $business->logo_url,
            'phone' => $business->phone, 'email' => $business->email, 'address' => $business->address,
            'latitude' => $business->latitude, 'longitude' => $business->longitude,
            // Listed one by one, so a private setting added later is not published by accident.
            'settings' => (object) array_intersect_key($business->settings ?? [],
                array_flip(['brand_colour', 'whatsapp', 'instagram', 'facebook', 'hours', 'shop_type'])),
        ]];
    }

    public function products(Request $request, string $slug)
    {
        $business = $this->open($slug);
        $search = trim((string) $request->query('search', ''));

        Tenant::set($business->id);
        try {
            return Product::query()
                ->addSelect(['id', 'name', 'description', 'selling_price', 'category_id', 'image_url', 'compare_at_price'])
                ->addSelect(['stock' => Inventory::query()->selectRaw('COALESCE(SUM(quantity), 0)')
                    ->whereColumn('product_id', 'products.id')])
                ->addSelect(['expired' => StockBatch::query()->expired()->selectRaw('COALESCE(SUM(stock_batches.quantity), 0)')
                    ->join('inventories', 'inventories.id', '=', 'stock_batches.inventory_id')
                    ->whereColumn('inventories.product_id', 'products.id')])
                ->when($search !== '', fn ($q) => $q->where('name', 'like', '%'.addcslashes($search, '%_\\').'%'))
                ->when($request->filled('category'), fn ($q) => $q->where('category_id', (int) $request->query('category')))
                ->when($request->query('sort') === 'sale', fn ($q) => $q->whereColumn('compare_at_price', '>', 'selling_price'))
                ->when(true, fn ($q) => match ((string) $request->query('sort')) {
                    'price_asc' => $q->orderBy('selling_price')->orderBy('name'),
                    'price_desc' => $q->orderByDesc('selling_price')->orderBy('name'),
                    'newest' => $q->orderByDesc('id'),
                    default => $q->orderBy('name'),
                })
                ->paginate(12)
                ->through(fn ($p) => [
                    'id' => $p->id, 'name' => $p->name, 'description' => $p->description,
                    'price' => $p->selling_price,
                    'compare_at_price' => (float) $p->compare_at_price > (float) $p->selling_price ? $p->compare_at_price : null, 'category_id' => $p->category_id, 'image_url' => $p->image_url, 'in_stock' => (int) $p->stock > (int) $p->expired,
                ]);
        } finally {
            Tenant::forget();
        }
    }

    /** Every category of the store, with how many products it has (empty ones show 0). */
    public function categories(string $slug)
    {
        $business = $this->open($slug);
        Tenant::set($business->id);
        try {
            return ['data' => Category::query()->select(['id', 'name'])
                ->addSelect(['products_count' => Product::query()->selectRaw('COUNT(*)')->whereColumn('category_id', 'categories.id')])
                ->orderBy('name')->get()];
        } finally {
            Tenant::forget();
        }
    }

    private function open(string $slug): Business
    {
        return Business::where('slug', $slug)->where('status', 'active')->firstOrFail();
    }
}
