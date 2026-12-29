<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class PaymentTransaction extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['order_id', 'phone', 'amount', 'status', 'checkout_request_id', 'receipt', 'result', 'payment_account_id'];
    protected $casts = ['amount' => 'decimal:2'];
}
