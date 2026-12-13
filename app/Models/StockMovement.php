<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class StockMovement extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['inventory_id', 'user_id', 'type', 'quantity', 'balance_after', 'note'];
}
