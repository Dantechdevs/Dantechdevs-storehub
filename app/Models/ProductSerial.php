<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class ProductSerial extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['product_id', 'serial', 'order_item_id', 'warranty_ends_on'];
}
