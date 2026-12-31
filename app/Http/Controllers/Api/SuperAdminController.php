<?php
namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\Business;
use App\Services\BusinessApprovals;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SuperAdminController
{
    public function overview()
    {
        return ['data' => [
            'businesses' => Business::count(),
            'active' => Business::where('status', 'active')->count(),
            'suspended' => Business::where('status', 'suspended')->count(),
            'users' => DB::table('users')->count(),
            'orders' => DB::table('orders')->count(),
        ]];
    }

    public function businesses(Request $request)
    {
        $request->validate(['search' => 'nullable|string|max:100', 'status' => 'nullable|in:pending,active,suspended,rejected']);

        return Business::query()
            ->when($request->query('search'), fn ($q, $s) => $q->where('name', 'like', '%'.$s.'%'))
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest('id')->paginate(20);
    }

    public function updateStatus(Request $request, Business $business, BusinessApprovals $approvals)
    {
        $data = $request->validate(['status' => 'required|in:active,suspended']);

        // Approving starts the free trial and tells the owner. Reactivating a suspended business changes neither.
        if ($data['status'] === 'active' && in_array($business->status, ['pending', 'rejected'], true)) {
            return ['data' => $approvals->approve($business)];
        }

        // The change and its record succeed or fail together.
        DB::transaction(function () use ($business, $data) {
            $from = $business->status;
            $business->forceFill($data)->save();
            if ($from !== $data['status']) {
                Audit::log('business.status', 'business', $business->id,
                    ['from' => $from, 'to' => $data['status']], $business->id);
            }
        });

        return ['data' => $business];
    }

    public function reject(Request $request, Business $business, BusinessApprovals $approvals)
    {
        $data = $request->validate(['reason' => 'required|string|min:5|max:500']);

        return ['data' => $approvals->reject($business, trim($data['reason']))];
    }

    public function updateBilling(Request $request)
    {
        $data = $request->validate([
            'trial_days' => 'required|integer|min:0|max:90',
            'due_days' => 'required|integer|min:1|max:60',
            'grace_days' => 'required|integer|min:0|max:60',
        ]);
        $profile = $request->validate([
            'platform_name' => 'sometimes|required|string|max:80',
            'country' => 'sometimes|required|string|max:60',
            'currency' => 'sometimes|required|string|size:3',
            'support_email' => 'sometimes|required|email|max:190',
            'tax_draft' => 'sometimes|boolean',
        ]);
        foreach ($profile as $key => $value) {
            DB::table('platform_profile')->updateOrInsert(['key' => $key], ['value' => $key === 'tax_draft' ? (string) (int) $value : $value]);
        }

        foreach ($data as $key => $value) {
            DB::table('platform_settings')->updateOrInsert(['key' => $key], ['value' => (int) $value]);
            config(["billing.$key" => (int) $value]);
        }
        Audit::log('platform.settings', 'platform', null, $data + $profile);

        return ['data' => $data];
    }

    public function auditLogs(Request $request)
    {
        $request->validate(['business_id' => 'nullable|integer', 'action' => 'nullable|string|max:60']);

        return AuditLog::with('user:id,name,email')
            ->when($request->query('business_id'), fn ($q, $id) => $q->where('business_id', (int) $id))
            ->when($request->query('action'), fn ($q, $a) => $q->where('action', $a))
            ->latest('id')->paginate(50);
    }
}
