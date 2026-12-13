<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['customer_id', 'location_id', 'order_number', 'idempotency_key', 'status',
        'payment_status', 'total', 'currency_code', 'delivery_address'];
    protected $casts = ['total' => 'decimal:2'];

    public function items() { return $this->hasMany(OrderItem::class); }
    public function payments() { return $this->hasMany(PaymentTransaction::class); }
}
