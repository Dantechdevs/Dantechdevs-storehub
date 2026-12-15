<?php
namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Support\Tenant;

/** The business owner's view of their own activity trail. */
class AuditLogController
{
    public function index()
    {
        return AuditLog::with('user:id,name')
            ->where('business_id', Tenant::id())
            ->latest('id')->paginate(30);
    }
}
