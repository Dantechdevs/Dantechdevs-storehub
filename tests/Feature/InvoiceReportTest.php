<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Location;
use App\Models\Product;
use App\Models\User;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoiceReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_invoices_count_as_sales_and_unpaid_balances_are_reported(): void
    {
        $user = User::factory()->create();
        $b = Business::create(['name' => 'H', 'slug' => 'h', 'country_code' => 'KE', 'currency_code' => 'KES']);
        $user->businesses()->attach($b, ['role' => 'owner']);
        Tenant::set($b->id);
        $location = Location::create(['name' => 'Main'])->id;
        $product = Product::create(['name' => 'Cement', 'sku' => 'C', 'selling_price' => 750, 'cost_price' => 600])->id;
        app(StockService::class)->move($location, $product, 10, 'receipt', $user->id);
        Tenant::forget();
        Sanctum::actingAs($user);
        $h = ['X-Business-ID' => $b->id];
        $body = ['customer_name' => 'Jane', 'location_id' => $location, 'items' => [
            ['product_id' => $product, 'quantity' => 2, 'unit_price' => 750],
            ['description' => 'Delivery', 'quantity' => 1, 'unit_price' => 500],
        ]];

        $this->postJson('/api/v1/documents', $body + ['type' => 'quotation'], $h)->assertCreated();
        $id = $this->postJson('/api/v1/documents', $body + ['type' => 'invoice', 'discount' => 100], $h)
            ->assertCreated()->assertJsonMissingPath('data.costs')->json('data.id');
        $this->postJson("/api/v1/documents/$id/payments", ['amount' => 900, 'method' => 'cash'], $h)->assertOk();

        $this->getJson('/api/v1/reports/summary', $h)->assertOk()
            ->assertJsonPath('data.today_sales', '1900.00')
            ->assertJsonPath('data.month_discounts', '100.00')
            ->assertJsonPath('data.month_gross_profit', '700.00');
        $day = now('Africa/Nairobi')->toDateString();
        $report = $this->getJson("/api/v1/reports/analysis?from=$day&to=$day", $h)->assertOk()->json('data');
        $this->assertEquals(1900, $report['totals']['sales']);
        $this->assertEquals(700, $report['totals']['profit']);
        $this->assertEquals(1000, $report['owed']['amount']);
        $this->assertSame(1, $report['owed']['invoices']);

        $second = $this->postJson('/api/v1/documents', $body + ['type' => 'invoice'], $h)->json('data.id');
        $this->postJson("/api/v1/documents/$second/cancel", [], $h)->assertOk();
        $this->getJson('/api/v1/reports/summary', $h)->assertJsonPath('data.today_sales', '1900.00');
    }
}
