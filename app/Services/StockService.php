<?php
namespace App\Services;

use App\Models\Inventory;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** The only place stock quantities change. */
class StockService
{
    public function move(int $locationId, int $productId, int $delta, string $type, int $userId, ?string $note = null): Inventory
    {
        return DB::transaction(function () use ($locationId, $productId, $delta, $type, $userId, $note) {
            $stock = Inventory::firstOrCreate(['location_id' => $locationId, 'product_id' => $productId]);

            // Check and change in one statement, so two sales cannot both take the last item.
            $changed = Inventory::whereKey($stock->id)->where('quantity', '>=', -$delta)
                ->increment('quantity', $delta);

            if (! $changed) {
                throw ValidationException::withMessages(['quantity' => 'Not enough stock.']);
            }

            $stock->refresh();
            StockMovement::create([
                'inventory_id' => $stock->id, 'user_id' => $userId, 'type' => $type,
                'quantity' => $delta, 'balance_after' => $stock->quantity, 'note' => $note,
            ]);

            return $stock;
        });
    }
}
