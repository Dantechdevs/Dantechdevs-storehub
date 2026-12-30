<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Location;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StockBatchTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $role = 'owner'): array
    {
        $b = Business::create([
            'name' => 'Shop', 'slug' => 'shop-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);
        Sanctum::actingAs($u);
        Tenant::set($b->id);
        $ids = [
            'location_id' => Location::create(['name' => 'Main'])->id,
            'product_id' => Product::create(['name' => 'Milk', 'sku' => 'M1', 'selling_price' => 60])->id,
        ];
        $supplier = Supplier::create(['name' => 'Dairy Ltd'])->id;
        Tenant::forget();

        return [['X-Business-ID' => $b->id], $ids, $supplier];
    }

    private function receive(array $h, array $ids, int $qty, array $extra = [])
    {
        return $this->postJson('/api/v1/inventory/receive', $ids + ['quantity' => $qty] + $extra, $h)->assertOk();
    }

    /** @return array<string, int> batch number => units left */
    private function left(array $h): array
    {
        return collect($this->getJson('/api/v1/inventory/batches', $h)->assertOk()->json('data'))
            ->pluck('quantity', 'batch_number')->all();
    }

    private function sell(array $h, array $ids, int $qty)
    {
        return $this->postJson('/api/v1/orders', [
            'location_id' => $ids['location_id'], 'items' => [['product_id' => $ids['product_id'], 'quantity' => $qty]],
        ], $h + ['Idempotency-Key' => (string) \Illuminate\Support\Str::uuid()]);
    }

    public function test_sales_use_the_earliest_expiry_and_cancelling_puts_it_back(): void
    {
        [$h, $ids, $supplier] = $this->shop();
        $this->receive($h, $ids, 5);
        $this->receive($h, $ids, 10, ['batch_number' => 'LATE', 'expiry_date' => now()->addDays(90)->toDateString()]);
        $this->receive($h, $ids, 4, ['batch_number' => 'SOON', 'expiry_date' => now()->addDays(10)->toDateString(), 'supplier_id' => $supplier]);

        $order = $this->sell($h, $ids, 6)->assertCreated()->json('data.id');
        $this->assertSame(['LATE' => 8], $this->left($h));

        $this->postJson("/api/v1/orders/$order/cancel", [], $h)->assertOk();
        $this->assertSame(['SOON' => 4, 'LATE' => 10], $this->left($h));
        $this->getJson('/api/v1/inventory/batches?expiring=30', $h)->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.supplier', 'Dairy Ltd');
    }

    public function test_expired_stock_cannot_be_sold_and_can_be_written_off(): void
    {
        [$h, $ids] = $this->shop();
        $this->receive($h, $ids, 3, ['batch_number' => 'OLD', 'expiry_date' => now()->addDays(2)->toDateString()]);
        $this->receive($h, $ids, 2);
        $this->travel(5)->days();

        $this->sell($h, $ids, 3)->assertStatus(422);
        $this->sell($h, $ids, 2)->assertCreated();
        $this->assertSame(['OLD' => 3], $this->left($h));

        $batch = $this->getJson('/api/v1/inventory/batches?expiring=0', $h)->json('data.0.id');
        $this->postJson("/api/v1/inventory/batches/$batch/write-off", ['note' => 'Expired'], $h)
            ->assertOk()->assertJsonPath('data.quantity', 0);
        $this->assertSame([], $this->left($h));
        $this->postJson("/api/v1/inventory/batches/$batch/write-off", ['note' => 'again'], $h)->assertStatus(409);
    }

    public function test_batches_are_private_and_protected(): void
    {
        [$a, $aIds, $aSupplier] = $this->shop();
        $this->receive($a, $aIds, 1, ['batch_number' => 'A', 'expiry_date' => now()->addYear()->toDateString()]);
        $batch = $this->getJson('/api/v1/inventory/batches', $a)->json('data.0.id');

        [$b, $bIds] = $this->shop();
        $this->getJson('/api/v1/inventory/batches', $b)->assertJsonCount(0, 'data');
        $this->postJson("/api/v1/inventory/batches/$batch/write-off", ['note' => 'x'], $b)->assertNotFound();
        $this->postJson('/api/v1/inventory/receive', $bIds + ['quantity' => 1, 'supplier_id' => $aSupplier], $b)->assertStatus(422);
        $this->postJson('/api/v1/inventory/receive', $bIds + ['quantity' => 1, 'expiry_date' => now()->subDays(2)->toDateString()], $b)->assertStatus(422);

        [$c] = $this->shop('cashier');
        $this->postJson("/api/v1/inventory/batches/$batch/write-off", ['note' => 'x'], $c)->assertForbidden();
    }
}
