<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class RestaurantTable extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['name', 'seats'];
}
