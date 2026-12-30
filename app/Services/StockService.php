<?php
namespace App\Services;

use App\Models\Inventory;
use App\Models\StockBatch;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** The only place stock quantities change. */
class StockService
{
    /**
     * @param  array|null  $delivery  supplier, batch number or expiry date of goods coming in
     * @param  int|null  $batchId  take from this batch only, e.g. to write it off
     */
    public function move(int $locationId, int $productId, int $delta, string $type, int $userId, ?string $note = null,
        ?array $delivery = null, ?int $batchId = null): Inventory
    {
        return DB::transaction(function () use ($locationId, $productId, $delta, $type, $userId, $note, $delivery, $batchId) {
            $stock = Inventory::firstOrCreate(['location_id' => $locationId, 'product_id' => $productId]);

            // Check and change in one statement, so two sales cannot both take the last item.
            $changed = Inventory::whereKey($stock->id)->where('quantity', '>=', -$delta)
                ->increment('quantity', $delta);

            if (! $changed) {
                throw ValidationException::withMessages(['quantity' => 'Not enough stock.']);
            }

            $stock->refresh();
            // Expired units stay on the shelf count until written off, but can never be sold.
            if ($type === 'sale' && $stock->quantity < StockBatch::where('inventory_id', $stock->id)->expired()->lockForUpdate()->sum('quantity')) {
                throw ValidationException::withMessages(['quantity' => 'Not enough stock that is still in date.']);
            }

            $movement = StockMovement::create([
                'inventory_id' => $stock->id, 'user_id' => $userId, 'type' => $type,
                'quantity' => $delta, 'balance_after' => $stock->quantity, 'note' => $note,
            ]);

            if ($delivery) {
                $batch = StockBatch::create($delivery + ['inventory_id' => $stock->id, 'received_quantity' => $delta, 'quantity' => $delta]);
                $this->record($batch->id, $movement->id, $delta);
            } elseif ($type === 'return') {
                $this->putBack($stock->id, $movement, $delta);
            } elseif ($delta < 0) {
                $this->takeFromBatches($stock->id, $movement, -$delta, $batchId);
            }

            return $stock;
        });
    }

    /** First expiry, first out. Whatever the batches do not cover comes from undated stock. */
    private function takeFromBatches(int $inventoryId, StockMovement $movement, int $units, ?int $batchId): void
    {
        $batches = StockBatch::where('inventory_id', $inventoryId)->where('quantity', '>', 0)
            ->when($batchId, fn ($q) => $q->whereKey($batchId))
            ->when($movement->type === 'sale', fn ($q) => $q->where(fn ($d) => $d
                ->whereNull('expiry_date')->orWhere('expiry_date', '>=', StockBatch::today())))
            ->byExpiry()->lockForUpdate()->get();

        foreach ($batches as $batch) {
            if ($units === 0) {
                break;
            }
            $taken = min($units, $batch->quantity);
            $batch->decrement('quantity', $taken);
            $this->record($batch->id, $movement->id, -$taken);
            $units -= $taken;
        }
    }

    /** Returns units to the batches the same order (the movement note) took them from. */
    private function putBack(int $inventoryId, StockMovement $movement, int $units): void
    {
        $taken = DB::table('batch_movements')
            ->join('stock_movements', 'stock_movements.id', '=', 'batch_movements.stock_movement_id')
            ->where('stock_movements.inventory_id', $inventoryId)
            ->where('stock_movements.note', $movement->note)
            ->whereIn('stock_movements.type', ['sale', 'return'])
            ->groupBy('batch_movements.stock_batch_id')
            ->selectRaw('batch_movements.stock_batch_id AS id, -SUM(batch_movements.quantity) AS units')
            ->get();

        foreach ($taken as $row) {
            $back = min($units, (int) $row->units);
            if ($back <= 0) {
                continue;
            }
            StockBatch::whereKey($row->id)->increment('quantity', $back);
            $this->record($row->id, $movement->id, $back);
            $units -= $back;
        }
    }

    private function record(int $batchId, int $movementId, int $quantity): void
    {
        DB::table('batch_movements')->insert([
            'stock_batch_id' => $batchId, 'stock_movement_id' => $movementId, 'quantity' => $quantity,
        ]);
    }
}
