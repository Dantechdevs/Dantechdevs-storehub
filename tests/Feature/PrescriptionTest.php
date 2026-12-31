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

class PrescriptionTest extends TestCase
{
    use RefreshDatabase;

    public function test_prescription_medicine_sells_only_at_the_till_with_a_reference(): void
    {
        $b = Business::create([
            'name' => 'Chemist', 'slug' => 'chemist', 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
        $b->forceFill(['status' => 'active'])->save();
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => 'owner']);
        Tenant::set($b->id);
        $location = Location::create(['name' => 'Main'])->id;
        $drug = Product::create(['name' => 'Amoxicillin', 'sku' => 'AMX', 'selling_price' => 300])->id;
        app(StockService::class)->move($location, $drug, 5, 'receipt', $u->id);
        Tenant::forget();
        Sanctum::actingAs($u);
        $h = ['X-Business-ID' => $b->id];

        $this->putJson("/api/v1/products/$drug/prescription", ['prescription_only' => true], $h)->assertOk();
        $body = ['location_id' => $location, 'items' => [['product_id' => $drug, 'quantity' => 1]]];
        $this->postJson('/api/v1/orders', $body, $h + ['Idempotency-Key' => 'a'])->assertStatus(422);
        $this->postJson('/api/v1/orders', $body + ['prescription_ref' => 'Dr Otieno, RX-12'], $h + ['Idempotency-Key' => 'b'])->assertCreated();
        $this->getJson('/api/v1/prescriptions', $h)->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.reference', 'Dr Otieno, RX-12')->assertJsonPath('data.0.items', '1 × Amoxicillin');

        $this->postJson('/api/v1/documents', ['type' => 'quotation', 'customer_name' => 'A', 'items' => [['product_id' => $drug, 'quantity' => 1, 'unit_price' => 300]]], $h)
            ->assertStatus(422);

        $token = $this->postJson('/api/v1/stores/chemist/cart')->assertCreated()->json('data.token');
        $this->postJson('/api/v1/stores/chemist/cart/items', ['product_id' => $drug, 'quantity' => 1], ['X-Cart-Token' => $token])->assertStatus(422);
        $this->getJson('/api/v1/stores/chemist/products')->assertJsonPath('data.0.prescription_only', true);
    }
}
