<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['code', 'type', 'value', 'min_order', 'max_uses', 'starts_at', 'expires_at', 'active'];
    protected $casts = [
        'value' => 'decimal:2', 'min_order' => 'decimal:2', 'active' => 'boolean',
        'starts_at' => 'datetime', 'expires_at' => 'datetime',
    ];
}
