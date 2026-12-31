<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['category_id', 'name', 'sku', 'description', 'cost_price', 'selling_price', 'compare_at_price', 'variant_of', 'base_name', 'size', 'colour'];
    protected $casts = ['prescription_only' => 'boolean', 'cost_price' => 'decimal:2', 'selling_price' => 'decimal:2', 'compare_at_price' => 'decimal:2'];

    protected static function booted(): void
    {
        static::deleting(fn (Product $p) => abort_if(
            Product::where('variant_of', $p->id)->exists(), 409, 'Delete its other sizes and colours first.'));
        static::creating(function (Product $p) {
            if ($p->variant_of) {
                $p->prescription_only = (bool) Product::whereKey($p->variant_of)->value('prescription_only');
            }
        });
        // Stock history must survive, so a stocked product cannot be deleted.
        static::deleting(fn (Product $p) => abort_if(
            Inventory::where('product_id', $p->id)->exists(), 409, 'This product has stock history.'));
    }
}
