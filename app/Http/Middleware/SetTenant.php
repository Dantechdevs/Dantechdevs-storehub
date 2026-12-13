<?php
namespace App\Http\Middleware;

use App\Support\Tenant;
use Closure;
use Illuminate\Http\Request;

class SetTenant
{
    public function handle(Request $request, Closure $next)
    {
        $business = $request->user()->businesses()
            ->whereKey((int) $request->header('X-Business-ID'))->first();
        abort_unless($business, 403, 'You do not belong to this business.');

        Tenant::set($business->id);
        $request->attributes->set('role', $business->pivot->role);

        try {
            return $next($request);
        } finally {
            Tenant::forget();
        }
    }
}
