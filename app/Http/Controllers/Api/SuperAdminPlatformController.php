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

        $off = DB::table('business_disabled_modules')->where('business_id', $business->id)->pluck('key')->all();

        return ['data' => [
            'modules' => collect(\App\Support\Permissions::MODULES)->map(fn ($label, $key) =>
                ['key' => $key, 'label' => $label, 'enabled' => ! in_array($key, $off)])->values(),
            'activity' => DB::table('audit_logs')->where('business_id', $business->id)->orderByDesc('id')
                ->limit(8)->get(['id', 'action', 'created_at']),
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

    public function setIndustry(Request $request, Business $business)
    {
        $type = $request->validate(['type' => ['required', \Illuminate\Validation\Rule::in(array_keys(config('shop_types')))]])['type'];

        DB::transaction(function () use ($business, $type) {
            $business->update(['settings' => array_merge($business->settings ?? [], ['shop_type' => $type])]);
            // Missing starter categories are added; existing ones are never removed.
            \App\Support\Tenant::set($business->id);
            try {
                foreach (config("shop_types.$type.categories") as $name) {
                    \App\Models\Category::firstOrCreate(['name' => $name]);
                }
            } finally {
                \App\Support\Tenant::forget();
            }
            Audit::log('business.industry', 'business', $business->id, ['type' => $type], $business->id);
        });

        return ['data' => true];
    }

    public function setModule(Request $request, Business $business, string $key)
    {
        abort_unless(isset(\App\Support\Permissions::MODULES[$key]), 404);
        $on = $request->validate(['enabled' => 'required|boolean'])['enabled'];
        $row = ['business_id' => $business->id, 'key' => $key];
        DB::table('business_disabled_modules')->where($row)->delete();
        if (! $on) {
            DB::table('business_disabled_modules')->insert($row);
        }
        \App\Support\Permissions::flush();
        Audit::log('business.module', 'business', $business->id, ['module' => $key, 'enabled' => (bool) $on], $business->id);

        return ['data' => true];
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

    public function industries()
    {
        $used = Business::pluck('settings')->countBy(fn ($s) => $s['shop_type'] ?? '');

        return ['data' => collect(config('shop_types'))->map(fn ($t, $key) => [
            'key' => $key, 'label' => $t['label'], 'categories' => $t['categories'],
            'hub' => $t['hub'] ?? null, 'businesses' => $used->get($key, 0),
        ])->values()];
    }

    public function users()
    {
        return DB::table('users')->orderByDesc('id')
            ->select('id', 'name', 'email', 'is_super_admin', 'created_at')
            ->selectSub(DB::table('business_users')->selectRaw('count(*)')->whereColumn('user_id', 'users.id'), 'businesses')
            ->paginate(20);
    }

    /** Shoppers' payments to businesses. Phone numbers are masked. */
    public function transactions()
    {
        return DB::table('payment_transactions')
            ->join('businesses', 'businesses.id', '=', 'payment_transactions.business_id')
            ->orderByDesc('payment_transactions.id')
            ->select('payment_transactions.id', 'businesses.name as business', 'payment_transactions.phone',
                'payment_transactions.amount', 'payment_transactions.status', 'payment_transactions.receipt',
                'payment_transactions.created_at')
            ->paginate(20)
            ->through(function ($row) {
                $row->phone = '••••••'.substr($row->phone, -3);

                return $row;
            });
    }

    public function settings()
    {
        return ['data' => [
            'Free trial (days)' => config('billing.trial_days'),
            'Invoice due after (days)' => config('billing.due_days'),
            'Grace period (days)' => config('billing.grace_days'),
            'Default plan' => config('billing.default_plan'),
            'Subscription M-Pesa mode' => config('mpesa.env', 'sandbox'),
        ], 'profile' => (object) DB::table('platform_profile')->pluck('value', 'key')->all()];
    }

    /** A new price applies to invoices raised from now on; existing invoices keep their amount. */
    public function updatePlan(Request $request, SubscriptionPlan $plan)
    {
        $data = $request->validate([
            'name' => 'required|string|max:60',
            'price' => 'required|numeric|min:0|max:999999999',
            'ai_monthly_limit' => 'sometimes|integer|min:0|max:1000000',
            'features' => 'sometimes|array|max:20',
            'features.*' => 'required|string|max:100',
        ]);

        DB::transaction(function () use ($plan, $data) {
            $from = $plan->price;
            $plan->forceFill($data)->save();
            Audit::log('plan.update', 'subscription_plan', $plan->id, ['from' => $from, 'to' => $plan->price]);
        });

        return ['data' => $plan];
    }
}
