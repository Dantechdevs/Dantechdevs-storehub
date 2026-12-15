<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Use after SetTenant: ->middleware(EnsureRole::class.':owner,manager') */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles)
    {
        abort_unless(
            in_array($request->attributes->get('role'), $roles, true),
            403,
            'Your role cannot do this.'
        );

        return $next($request);
    }
}
