<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Part of a stock level that arrived together. Stock not covered by a batch has no known expiry. */
class StockBatch extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['inventory_id', 'supplier_id', 'batch_number', 'expiry_date', 'received_quantity', 'quantity'];
    protected $casts = ['received_quantity' => 'integer', 'quantity' => 'integer'];

    /** The shop's date, not the server's: expiry turns over at midnight in Kenya. */
    public static function today(): string
    {
        return now('Africa/Nairobi')->toDateString();
    }

    /** The last day printed on the pack is still sellable. */
    public function scopeExpired(Builder $query): void
    {
        $query->where('expiry_date', '<', self::today());
    }

    /** First to expire first; batches without a date go last. */
    public function scopeByExpiry(Builder $query): void
    {
        $query->orderByRaw('expiry_date IS NULL')->orderBy('expiry_date')->orderBy('id');
    }

    /** Expired units still on hand, per product. @return \Illuminate\Support\Collection<int, int> */
    public static function expiredUnits(iterable $productIds, ?int $locationId = null)
    {
        return self::query()->expired()
            ->join('inventories', 'inventories.id', '=', 'stock_batches.inventory_id')
            ->whereIn('inventories.product_id', $productIds)
            ->when($locationId, fn ($q) => $q->where('inventories.location_id', $locationId))
            ->groupBy('inventories.product_id')
            ->selectRaw('inventories.product_id, SUM(stock_batches.quantity) AS units')
            ->pluck('units', 'product_id');
    }
}
