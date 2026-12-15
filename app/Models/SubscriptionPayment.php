<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class SubscriptionPayment extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['invoice_id', 'phone', 'amount', 'status', 'checkout_request_id', 'receipt', 'result'];
    protected $casts = ['amount' => 'decimal:2'];
}
