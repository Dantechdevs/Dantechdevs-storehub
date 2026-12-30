<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubscriptionPlan extends Model
{
    protected $casts = ['price' => 'decimal:2', 'features' => 'array', 'ai_monthly_limit' => 'integer'];
}
