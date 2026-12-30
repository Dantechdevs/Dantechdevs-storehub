<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Inventory;
use App\Models\Location;
use App\Models\Product;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DocumentTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $role = 'owner'): array
    {
        $b = Business::create(['name' => 'Hardware', 'slug' => 'h-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);
        Sanctum::actingAs($u);
        Tenant::set($b->id);
        $location = Location::create(['name' => 'Main'])->id;
        $product = Product::create(['name' => 'Cement', 'sku' => 'C1', 'selling_price' => 750])->id;
        Tenant::forget();

        return [['X-Business-ID' => $b->id], $location, $product, $b->id];
    }

    private function stock(int $business): int
    {
        return (int) Inventory::withoutGlobalScope('business')->where('business_id', $business)->sum('quantity');
    }

    private function body(string $type, int $location, int $product): array
    {
        return ['type' => $type, 'customer_name' => 'Jane', 'location_id' => $location, 'items' => [
            ['product_id' => $product, 'quantity' => 4, 'unit_price' => 700],
            ['description' => 'Delivery', 'quantity' => 1.5, 'unit_price' => 1000],
        ]];
    }

    public function test_quotation_becomes_an_invoice_that_takes_stock_and_is_paid_in_parts(): void
    {
        [$h, $location, $product, $business] = $this->shop();
        $this->postJson('/api/v1/inventory/receive', ['location_id' => $location, 'product_id' => $product, 'quantity' => 10], $h)->assertOk();

        $quote = $this->postJson('/api/v1/documents', $this->body('quotation', $location, $product), $h)
            ->assertCreated()->assertJsonPath('data.number', 'QUO-0001')->assertJsonPath('data.total', '4300.00')->json('data.id');
        $this->assertSame(10, $this->stock($business));

        $invoice = $this->postJson("/api/v1/documents/$quote/invoice", ['location_id' => $location], $h)
            ->assertCreated()->assertJsonPath('data.number', 'INV-0001')->json('data.id');
        $this->assertSame(6, $this->stock($business));
        $this->postJson("/api/v1/documents/$quote/invoice", ['location_id' => $location], $h)->assertStatus(422);

        $this->postJson("/api/v1/documents/$invoice/payments", ['amount' => 1000, 'method' => 'cash'], $h)
            ->assertOk()->assertJsonPath('data.status', 'part_paid');
        $this->postJson("/api/v1/documents/$invoice/payments", ['amount' => 5000, 'method' => 'cash'], $h)->assertStatus(422);
        $this->postJson("/api/v1/documents/$invoice/cancel", [], $h)->assertStatus(422);
        $this->postJson("/api/v1/documents/$invoice/payments", ['amount' => 3300, 'method' => 'mpesa', 'reference' => 'ABC'], $h)
            ->assertOk()->assertJsonPath('data.status', 'paid');
        $this->getJson("/api/v1/documents/$invoice", $h)->assertOk()->assertJsonCount(2, 'data.payments');
    }

    public function test_cancelling_an_unpaid_invoice_returns_stock_and_no_stock_means_no_invoice(): void
    {
        [$h, $location, $product, $business] = $this->shop();
        $this->postJson('/api/v1/documents', $this->body('invoice', $location, $product), $h)->assertStatus(422);
        $this->getJson('/api/v1/documents?type=invoice', $h)->assertJsonCount(0, 'data');

        $this->postJson('/api/v1/inventory/receive', ['location_id' => $location, 'product_id' => $product, 'quantity' => 5], $h);
        $id = $this->postJson('/api/v1/documents', $this->body('invoice', $location, $product), $h)->assertCreated()->json('data.id');
        $this->assertSame(1, $this->stock($business));
        $this->postJson("/api/v1/documents/$id/cancel", [], $h)->assertOk();
        $this->assertSame(5, $this->stock($business));
    }

    public function test_sellers_cannot_change_prices_and_other_shops_see_nothing(): void
    {
        [$h, $location, $product] = $this->shop('cashier');
        $id = $this->postJson('/api/v1/documents', $this->body('quotation', $location, $product) + ['discount' => 500], $h)
            ->assertCreated()->assertJsonPath('data.items.0.unit_price', '750.00')
            ->assertJsonPath('data.discount', '0.00')->json('data.id');

        [$other] = $this->shop();
        $this->getJson("/api/v1/documents/$id", $other)->assertNotFound();
        $this->postJson("/api/v1/documents/$id/cancel", [], $other)->assertNotFound();
    }
}
