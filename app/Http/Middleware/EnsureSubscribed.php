<?php
namespace App\Http\Middleware;

use App\Services\SubscriptionService;
use Closure;
use Illuminate\Http\Request;

class EnsureSubscribed
{
    public function __construct(private SubscriptionService $subscriptions) {}

    public function handle(Request $request, Closure $next)
    {
        // Overdue accounts become read-only. No data is removed.
        abort_if(! $request->isMethodSafe() && $this->subscriptions->isRestricted(), 402, 'Your subscription is overdue.');

        return $next($request);
    }
}
