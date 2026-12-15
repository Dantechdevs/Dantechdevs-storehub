<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class CouponRedemption extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['coupon_id', 'order_id', 'amount', 'released_at'];
    protected $casts = ['amount' => 'decimal:2', 'released_at' => 'datetime'];
}
