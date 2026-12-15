<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class CustomerAddress extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['customer_id', 'address_line', 'town', 'county', 'notes', 'is_default'];
    protected $casts = ['is_default' => 'boolean'];
}
