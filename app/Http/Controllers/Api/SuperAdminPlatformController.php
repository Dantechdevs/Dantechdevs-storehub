<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\SubscriptionPlan;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Platform-wide reads. Uses the query builder on purpose: tenant models refuse to cross businesses. */
class SuperAdminPlatformController
{
    public function insights()
    {
        $paid = DB::table('subscription_payments')->where('status', 'success')
            ->where('created_at', '>=', now()->startOfMonth()->subMonths(5))->get(['amount', 'created_at']);
        $joined = DB::table('businesses')->where('created_at', '>=', now()->startOfMonth()->subMonths(5))->pluck('created_at');

        $monthly = collect(range(5, 0))->map(function ($ago) use ($paid, $joined) {
            $month = now()->startOfMonth()->subMonths($ago)->format('Y-m');

            return [
                'month' => $month,
                'businesses' => $joined->filter(fn ($at) => str_starts_with((string) $at, $month))->count(),
                'collected' => (float) $paid->filter(fn ($p) => str_starts_with((string) $p->created_at, $month))->sum('amount'),
            ];
        });

        // Active, out-of-trial businesses at their plan price.
        $planValue = DB::table('subscriptions')
            ->join('businesses', 'businesses.id', '=', 'subscriptions.business_id')
            ->join('subscription_plans', 'subscription_plans.id', '=', 'subscriptions.plan_id')
            ->where('businesses.status', 'active')
            ->where(fn ($q) => $q->whereNull('businesses.trial_ends_at')->orWhere('businesses.trial_ends_at', '<=', now()))
            ->sum('subscription_plans.price');

        $unpaid = DB::table('subscription_invoices')->whereNull('paid_at');

        return ['data' => [
            'on_trial' => Business::where('trial_ends_at', '>', now())->count(),
            'monthly_plan_value' => (float) $planValue,
            'collected_this_month' => $monthly->last()['collected'],
            'outstanding' => (float) (clone $unpaid)->sum('amount'),
            'overdue_invoices' => (clone $unpaid)->where('due_at', '<', now())->count(),
            'monthly' => $monthly->values(),
        ]];
    }

    public function business(Business $business)
    {
        $owner = $business->users()->wherePivot('role', 'owner')->first();
        $count = fn (string $table) => DB::table($table)->where('business_id', $business->id)->count();
        $plan = DB::table('subscriptions')->join('subscription_plans', 'subscription_plans.id', '=', 'subscriptions.plan_id')
            ->where('business_id', $business->id)->value('subscription_plans.name');

        return ['data' => [
            'id' => $business->id, 'name' => $business->name, 'slug' => $business->slug,
            'status' => $business->status, 'email' => $business->email, 'phone' => $business->phone,
            'industry' => ($business->settings ?? [])['shop_type'] ?? null,
            'created_at' => $business->created_at, 'trial_ends_at' => $business->trial_ends_at,
            'owner' => $owner ? ['name' => $owner->name, 'email' => $owner->email] : null,
            'plan' => $plan,
            'staff' => $count('business_users'), 'products' => $count('products'), 'orders' => $count('orders'),
            'unpaid' => (float) DB::table('subscription_invoices')->where('business_id', $business->id)->whereNull('paid_at')->sum('amount'),
        ]];
    }

    public function payments()
    {
        return DB::table('subscription_payments')
            ->join('businesses', 'businesses.id', '=', 'subscription_payments.business_id')
            ->orderByDesc('subscription_payments.id')
            ->select('subscription_payments.id', 'businesses.name as business', 'subscription_payments.amount',
                'subscription_payments.status', 'subscription_payments.receipt', 'subscription_payments.created_at')
            ->paginate(20);
    }

    public function plans()
    {
        return ['data' => SubscriptionPlan::orderBy('price')->get()];
    }

    /** A new price applies to invoices raised from now on; existing invoices keep their amount. */
    public function updatePlan(Request $request, SubscriptionPlan $plan)
    {
        $data = $request->validate([
            'name' => 'required|string|max:60',
            'price' => 'required|numeric|min:0|max:999999999',
        ]);

        DB::transaction(function () use ($plan, $data) {
            $from = $plan->price;
            $plan->forceFill($data)->save();
            Audit::log('plan.update', 'subscription_plan', $plan->id, ['from' => $from, 'to' => $plan->price]);
        });

        return ['data' => $plan];
    }
}
