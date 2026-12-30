<?php
namespace App\Http\Middleware;

use App\Support\Tenant;
use Closure;
use Illuminate\Http\Request;

class SetTenant
{
    public function handle(Request $request, Closure $next)
    {
        // A person given a password by someone else must choose their own before doing anything.
        if ($request->user()->must_change_password) {
            return response()->json([
                'message' => 'Please change your password to continue.',
                'code' => 'password_change_required',
            ], 403);
        }

        $business = $request->user()->businesses()
            ->whereKey((int) $request->header('X-Business-ID'))->first();
        abort_unless($business, 403, 'You do not belong to this business.');

        abort_if($business->status === 'suspended', 403, 'This business is suspended.');
        abort_if($business->status === 'rejected', 403,
            'This application was not approved.'.($business->rejection_reason ? ' Reason: '.$business->rejection_reason : ''));

        Tenant::set($business->id);
        $request->attributes->set('role', $business->pivot->role);

        try {
            return $next($request);
        } finally {
            Tenant::forget();
        }
    }
}
