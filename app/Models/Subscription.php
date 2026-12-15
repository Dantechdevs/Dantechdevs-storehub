<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class Subscription extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['plan_id', 'next_plan_id', 'period_start', 'period_end'];
    protected $casts = ['period_start' => 'datetime', 'period_end' => 'datetime'];

    public function plan() { return $this->belongsTo(SubscriptionPlan::class); }
}
