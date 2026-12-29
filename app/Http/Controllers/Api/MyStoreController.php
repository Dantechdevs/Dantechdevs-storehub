<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Product;
use App\Support\Permissions;
use App\Support\Tenant;
use Illuminate\Http\Request;

class MyStoreController
{
    public function __invoke(Request $request)
    {
        $business = Business::findOrFail(Tenant::id());

        return ['data' => [
            'name' => $business->name, 'slug' => $business->slug, 'status' => $business->status,
            'currency_code' => $business->currency_code, 'products' => Product::count(),
            'role' => $request->attributes->get('role'),
            'permissions' => Permissions::for($request->attributes->get('role')),
        ]];
    }
}
