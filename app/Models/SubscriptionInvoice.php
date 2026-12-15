<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class SubscriptionInvoice extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['number', 'amount', 'currency_code', 'period_start', 'period_end', 'due_at', 'paid_at', 'reference'];
    protected $casts = ['amount' => 'decimal:2', 'period_start' => 'datetime', 'period_end' => 'datetime',
        'due_at' => 'datetime', 'paid_at' => 'datetime'];
}
