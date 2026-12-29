<?php
namespace App\Http\Middleware;

use App\Support\Permissions;
use Closure;
use Illuminate\Http\Request;

/** Use after SetTenant: ->middleware(EnsurePermission::class.':team.manage') */
class EnsurePermission
{
    public function handle(Request $request, Closure $next, string $permission)
    {
        Permissions::authorize($request, $permission);

        return $next($request);
    }
}
