<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['category_id', 'name', 'sku', 'description', 'cost_price', 'selling_price'];
    protected $casts = ['cost_price' => 'decimal:2', 'selling_price' => 'decimal:2'];
}
