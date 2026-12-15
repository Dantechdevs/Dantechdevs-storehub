<?php
namespace App\Services;

use App\Models\Business;
use App\Models\Subscription;
use App\Models\SubscriptionInvoice;
use App\Models\SubscriptionPlan;
use Illuminate\Support\Facades\DB;

/** All methods run inside the current tenant. Billing is in arrears. */
class SubscriptionService
{
    public function ensure(Business $business): Subscription
    {
        $start = $business->trial_ends_at ?? $business->created_at->addDays(config('billing.trial_days'));

        return Subscription::first() ?? Subscription::create([
            'plan_id' => SubscriptionPlan::where('code', config('billing.default_plan'))->value('id'),
            'period_start' => $start,
            'period_end' => $start->copy()->addMonthNoOverflow(),
        ]);
    }

    /** Invoices every finished period once. */
    public function bill(Business $business): void
    {
        $this->ensure($business);

        DB::transaction(function () use ($business) {
            $sub = Subscription::lockForUpdate()->firstOrFail();

            while ($sub->period_end->isPast()) {
                $plan = $sub->plan()->first();
                SubscriptionInvoice::firstOrCreate(['period_start' => $sub->period_start], [
                    'number' => "INV-{$business->id}-".$sub->period_start->format('Ymd'),
                    'amount' => $plan->price, 'currency_code' => $plan->currency_code,
                    'period_end' => $sub->period_end, 'due_at' => now()->addDays(config('billing.due_days')),
                ]);
                $sub->update([
                    'plan_id' => $sub->next_plan_id ?? $sub->plan_id, 'next_plan_id' => null,
                    'period_start' => $sub->period_end,
                    'period_end' => $sub->period_end->copy()->addMonthNoOverflow(),
                ]);
            }
        });
    }

    public function isRestricted(): bool
    {
        return SubscriptionInvoice::whereNull('paid_at')
            ->where('due_at', '<', now()->subDays(config('billing.grace_days')))->exists();
    }
}
