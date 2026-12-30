<?php
namespace App\Services;

use App\Mail\BusinessApproved;
use App\Mail\BusinessRejected;
use App\Models\Business;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

/** What happens when the Super Admin decides on a business that applied to join. */
class BusinessApprovals
{
    /** A business waiting for approval, or one that was rejected, becomes active and its free trial starts now. */
    public function approve(Business $business): Business
    {
        DB::transaction(function () use ($business) {
            $from = $business->status;
            $trialEnds = now()->addDays((int) config('billing.trial_days'));

            $business->forceFill([
                'status' => 'active', 'trial_ends_at' => $trialEnds,
                'approved_at' => now(), 'rejection_reason' => null,
            ])->save();

            // If billing already worked out a first period from the old trial date, move it too.
            // Once an invoice exists the dates are history and stay as they are.
            if (! DB::table('subscription_invoices')->where('business_id', $business->id)->exists()) {
                DB::table('subscriptions')->where('business_id', $business->id)->update([
                    'period_start' => $trialEnds,
                    'period_end' => $trialEnds->copy()->addMonthNoOverflow(),
                    'updated_at' => now(),
                ]);
            }

            Audit::log('business.status', 'business', $business->id,
                ['from' => $from, 'to' => 'active', 'trial_restarted' => true], $business->id);
        });

        $this->tell($business, fn () => new BusinessApproved($business));

        return $business;
    }

    public function reject(Business $business, string $reason): Business
    {
        if ($business->status !== 'pending') {
            throw ValidationException::withMessages(['status' => 'Only a business awaiting approval can be rejected.']);
        }

        DB::transaction(function () use ($business, $reason) {
            $business->forceFill(['status' => 'rejected', 'rejection_reason' => $reason])->save();
            Audit::log('business.rejected', 'business', $business->id, ['reason' => $reason], $business->id);
        });

        $this->tell($business, fn () => new BusinessRejected($business, $reason));

        return $business;
    }

    /** A mail problem must never undo the decision: the Super Admin has already made it. */
    private function tell(Business $business, callable $mailable): void
    {
        $owners = User::whereIn('id', DB::table('business_users')
            ->where('business_id', $business->id)->where('role', 'owner')->pluck('user_id'))->get();

        foreach ($owners as $owner) {
            try {
                Mail::to($owner->email)->send($mailable());
            } catch (Throwable $e) {
                report($e);
            }
        }
    }
}
