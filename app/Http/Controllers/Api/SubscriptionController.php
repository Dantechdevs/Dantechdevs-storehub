<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\SubscriptionInvoice;
use App\Models\SubscriptionPlan;
use App\Services\SubscriptionService;
use App\Support\Tenant;
use Illuminate\Http\Request;

class SubscriptionController
{
    public function show(SubscriptionService $service)
    {
        $subscription = $service->ensure(Business::findOrFail(Tenant::id()))->load('plan');

        return ['data' => ['subscription' => $subscription, 'restricted' => $service->isRestricted(),
            'plans' => SubscriptionPlan::orderBy('price')->get()]];
    }

    public function changePlan(Request $request, SubscriptionService $service)
    {
        abort_unless($request->attributes->get('role') === 'owner', 403);
        $code = $request->validate(['plan' => 'required|exists:subscription_plans,code'])['plan'];
        $subscription = $service->ensure(Business::findOrFail(Tenant::id()));
        $subscription->update(['next_plan_id' => SubscriptionPlan::where('code', $code)->value('id')]);

        return ['data' => $subscription];
    }

    public function invoices(Request $request)
    {
        abort_unless(in_array($request->attributes->get('role'), ['owner', 'manager']), 403);

        return SubscriptionInvoice::latest('period_start')->paginate(20);
    }
}
