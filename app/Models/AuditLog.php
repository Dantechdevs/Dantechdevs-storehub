<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use LogicException;

/**
 * Deliberately NOT tenant-scoped: Super Admin reads across businesses, and owners are
 * limited to their own rows by the controller. Rows can be added, never edited or removed.
 */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['business_id', 'user_id', 'action', 'subject_type', 'subject_id', 'meta', 'ip'];
    protected $casts = ['meta' => 'array', 'created_at' => 'datetime'];

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Audit log entries cannot be changed.'));
        static::deleting(fn () => throw new LogicException('Audit log entries cannot be deleted.'));
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
