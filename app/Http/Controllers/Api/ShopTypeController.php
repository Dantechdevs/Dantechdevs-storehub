<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Category;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ShopTypeController
{
    public function index()
    {
        $business = Business::findOrFail(Tenant::id());

        return ['data' => [
            'current' => ($business->settings ?? [])['shop_type'] ?? null,
            'types' => collect(config('shop_types'))->map(fn ($t, $key) => ['key' => $key, 'label' => $t['label'], 'categories' => $t['categories']])->values(),
        ]];
    }

    /** Records the shop type and adds its starter categories. Categories that already exist are left alone. */
    public function store(Request $request)
    {
        $data = $request->validate(['type' => ['required', Rule::in(array_keys(config('shop_types')))]]);
        $business = Business::findOrFail(Tenant::id());

        $added = 0;
        foreach (config("shop_types.{$data['type']}.categories") as $name) {
            $added += Category::firstOrCreate(['name' => $name])->wasRecentlyCreated ? 1 : 0;
        }
        $business->update(['settings' => array_merge($business->settings ?? [], ['shop_type' => $data['type']])]);
        Audit::log('settings.shop_type', 'business', $business->id, ['type' => $data['type']]);

        return ['data' => ['type' => $data['type'], 'categories_added' => $added]];
    }
}
