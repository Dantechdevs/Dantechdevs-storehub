<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class OrderStatusHistory extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['order_id', 'user_id', 'status'];
}
