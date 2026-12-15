<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class CartItem extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['cart_id', 'product_id', 'quantity'];
}
