<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Product;
use App\Support\Tenant;

class MyStoreController
{
    public function __invoke()
    {
        $business = Business::findOrFail(Tenant::id());

        return ['data' => [
            'name' => $business->name, 'slug' => $business->slug, 'status' => $business->status,
            'currency_code' => $business->currency_code, 'products' => Product::count(),
        ]];
    }
}
