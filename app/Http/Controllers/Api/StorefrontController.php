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
            $page = Product::query()
                // One card per product: its other sizes and colours travel inside it.
                ->whereNull('variant_of')
                ->select(['id', 'name', 'base_name', 'size', 'colour', 'description', 'selling_price', 'category_id', 'image_url', 'compare_at_price', 'prescription_only'])
                ->when($search !== '', function ($q) use ($search) {
                    $like = '%'.addcslashes($search, '%_\\').'%';
                    $q->where(fn ($w) => $w->where('name', 'like', $like)
                        ->orWhereIn('id', Product::query()->select('variant_of')->whereNotNull('variant_of')->where('name', 'like', $like)));
                })
                ->when($request->filled('category'), fn ($q) => $q->where('category_id', (int) $request->query('category')))
                ->when($request->query('sort') === 'sale', fn ($q) => $q->whereColumn('compare_at_price', '>', 'selling_price'))
                ->when(true, fn ($q) => match ((string) $request->query('sort')) {
                    'price_asc' => $q->orderBy('selling_price')->orderBy('name'),
                    'price_desc' => $q->orderByDesc('selling_price')->orderBy('name'),
                    'newest' => $q->orderByDesc('id'),
                    default => $q->orderBy('name'),
                })
                ->paginate(12);

            $variants = Product::whereIn('variant_of', $page->pluck('id'))->orderBy('id')->get()->groupBy('variant_of');
            $ids = $page->pluck('id')->merge($variants->flatten()->pluck('id'));
            $stock = Inventory::whereIn('product_id', $ids)->groupBy('product_id')
                ->selectRaw('product_id, SUM(quantity) AS units')->pluck('units', 'product_id');
            $expired = StockBatch::expiredUnits($ids);
            $item = fn (Product $p) => [
                'id' => $p->id, 'price' => $p->selling_price,
                'compare_at_price' => (float) $p->compare_at_price > (float) $p->selling_price ? $p->compare_at_price : null,
                'image_url' => $p->image_url, 'in_stock' => (int) ($stock[$p->id] ?? 0) > (int) ($expired[$p->id] ?? 0),
            ];

            return $page->through(function (Product $p) use ($variants, $item) {
                $family = $p->base_name === null ? collect() : collect([$p])->merge($variants->get($p->id, []));
                $options = $family->map(fn (Product $v) => $item($v) + ['size' => $v->size, 'colour' => $v->colour]);

                return [
                    ...$item($p), 'name' => $p->base_name ?? $p->name, 'description' => $p->description,
                    'category_id' => $p->category_id, 'prescription_only' => $p->prescription_only,
                    'image_url' => $p->image_url ?? $family->firstWhere('image_url', '!=', null)?->image_url,
                    'in_stock' => $family->isEmpty() ? $item($p)['in_stock'] : $options->contains('in_stock', true),
                    'variants' => $options->values(),
                ];
            });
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
                ->addSelect(['products_count' => Product::query()->selectRaw('COUNT(*)')->whereColumn('category_id', 'categories.id')->whereNull('variant_of')])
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
