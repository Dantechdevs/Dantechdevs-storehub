<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class Appointment extends Model
{
    use BelongsToBusiness;

    protected $table = 'appointments';

    protected $fillable = ['service_id', 'stylist_id', 'customer_name', 'customer_phone', 'starts_at', 'ends_at', 'price', 'status', 'note', 'order_id'];

    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'price' => 'decimal:2'];
}
