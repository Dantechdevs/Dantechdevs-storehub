<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['order_id', 'product_id', 'name', 'unit_price', 'cost_price', 'quantity', 'line_total'];
    protected $casts = ['unit_price' => 'decimal:2', 'cost_price' => 'decimal:2', 'line_total' => 'decimal:2'];
}
