<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class ProductSerial extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['product_id', 'serial', 'order_item_id', 'document_id', 'warranty_ends_on'];

    public function scopeUnsold($query)
    {
        return $query->whereNull('order_item_id')->whereNull('document_id');
    }
}
