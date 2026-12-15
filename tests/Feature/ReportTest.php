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

class ReportTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $slug): array
    {
        $user = User::factory()->create();
        $business = Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE', 'currency_code' => 'KES']);
        $user->businesses()->attach($business, ['role' => 'owner']);
        Tenant::set($business->id);
        $location = Location::create(['name' => 'Main']);
        $product = Product::create(['name' => 'Sugar', 'sku' => 'S1', 'selling_price' => 180, 'cost_price' => 150]);
        app(StockService::class)->move($location->id, $product->id, 10, 'receipt', $user->id);
        Tenant::forget();

        return [$user, ['X-Business-ID' => $business->id], ['location_id' => $location->id,
            'items' => [['product_id' => $product->id, 'quantity' => 3]]]];
    }

    public function test_profit_uses_the_cost_at_time_of_sale_and_stays_private(): void
    {
        [$a, $ha, $body] = $this->shop('a');
        [$b, $hb] = $this->shop('b');

        Sanctum::actingAs($a);
        $id = $this->postJson('/api/v1/orders', $body, $ha + ['Idempotency-Key' => 'k1'])->json('data.id');
        $this->getJson('/api/v1/reports/summary', $ha)->assertOk()
            ->assertJsonPath('data.today_sales', '540.00')
            ->assertJsonPath('data.month_gross_profit', '90.00')
            ->assertJsonPath('data.items_without_cost', 0);

        $this->postJson("/api/v1/orders/$id/cancel", [], $ha)->assertOk();
        $this->getJson('/api/v1/reports/summary', $ha)->assertJsonPath('data.today_sales', '0.00');

        Sanctum::actingAs($b);
        $this->getJson('/api/v1/reports/summary', $hb)->assertJsonPath('data.month_sales', '0.00');
    }
}
