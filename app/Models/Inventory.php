<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class Inventory extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['location_id', 'product_id', 'reorder_level'];
    protected $casts = ['quantity' => 'integer', 'reorder_level' => 'integer'];
}
