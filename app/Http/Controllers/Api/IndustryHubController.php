<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Category;
use App\Models\Inventory;
use App\Models\Product;
use App\Support\Tenant;

/** The business's industry hub: stock health by category. No prices or costs, so every staff role may see it. */
class IndustryHubController
{
    public function __invoke()
    {
        $business = Business::findOrFail(Tenant::id());
        $type = ($business->settings ?? [])['shop_type'] ?? null;
        $stock = Inventory::get(['product_id', 'quantity', 'reorder_level'])->groupBy('product_id');
        $names = Category::pluck('name', 'id');

        $categories = Product::get(['id', 'category_id'])
            ->groupBy(fn ($p) => $names[$p->category_id] ?? 'Uncategorised')
            ->map(fn ($products, $name) => [
                'name' => $name,
                'products' => $products->count(),
                'units' => (int) $products->sum(fn ($p) => $stock->get($p->id)?->sum('quantity') ?? 0),
                'low' => $products->filter(fn ($p) => $stock->get($p->id)?->contains(fn ($i) => $i->quantity <= $i->reorder_level))->count(),
            ])->sortBy('name')->values();

        return ['data' => ['type' => $type, 'hub' => config("shop_types.$type.hub"), 'categories' => $categories]];
    }
}

