<?php
namespace App\Support;

use App\Models\AuditLog;
use Illuminate\Support\Facades\Context;

class Audit
{
    /**
     * Record who did what. Pass ids, roles and changed field NAMES, never secrets or full personal data.
     * Keys that look like credentials are dropped as a safety net.
     * $userId is for moments when nobody is signed in yet (login, password reset).
     */
    public static function log(string $action, ?string $subjectType = null, ?int $subjectId = null,
        array $meta = [], ?int $businessId = null, ?int $userId = null): void
    {
        $request = request();

        AuditLog::create([
            'business_id' => $businessId ?? Context::getHidden('business_id'),
            'user_id' => $userId ?? $request?->user()?->id,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'meta' => $meta === [] ? null : self::clean($meta),
            'ip' => $request?->ip(),
        ]);
    }

    private static function clean(array $meta): array
    {
        $out = [];
        foreach ($meta as $key => $value) {
            if (is_string($key) && preg_match('/pass|token|secret|key|credential/i', $key)) {
                continue;
            }
            $out[$key] = is_array($value) ? self::clean($value) : $value;
        }

        return $out;
    }
}
