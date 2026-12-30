<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

/** A quotation or an invoice. Lines are kept as they were written, even if a product later changes. */
class Document extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['type', 'sequence', 'number', 'status', 'customer_name', 'customer_phone', 'issue_date',
        'due_date', 'location_id', 'items', 'currency_code', 'subtotal', 'discount', 'total', 'amount_paid',
        'notes', 'quotation_id', 'user_id', 'costs'];
    protected $hidden = ['costs'];
    protected $casts = ['items' => 'array', 'costs' => 'array', 'subtotal' => 'decimal:2', 'discount' => 'decimal:2',
        'total' => 'decimal:2', 'amount_paid' => 'decimal:2'];
}
