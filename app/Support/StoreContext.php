<?php
namespace App\Support;

use App\Models\Business;
use Closure;

/** Runs public storefront work inside one open business and always leaves the tenant context clean. */
class StoreContext
{
    public static function run(string $slug, Closure $callback): mixed
    {
        $business = Business::where('slug', $slug)->where('status', 'active')->firstOrFail();

        Tenant::set($business->id);
        try {
            return $callback($business);
        } finally {
            Tenant::forget();
        }
    }
}
