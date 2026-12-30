<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SupplierTest extends TestCase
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

        return ['X-Business-ID' => $b->id];
    }

    public function test_owner_manages_suppliers_and_other_shops_cannot_touch_them(): void
    {
        $mine = $this->shop();
        $id = $this->postJson('/api/v1/suppliers', ['name' => 'Acme Supplies', 'phone' => '0700000000'], $mine)
            ->assertCreated()->json('data.id');
        $this->postJson('/api/v1/suppliers', ['name' => 'Acme Supplies'], $mine)->assertStatus(422);
        $this->putJson("/api/v1/suppliers/$id", ['name' => 'Acme Supplies', 'phone' => '0711111111'], $mine)->assertOk();

        $theirs = $this->shop();
        $this->getJson('/api/v1/suppliers', $theirs)->assertOk()->assertJsonCount(0, 'data');
        $this->deleteJson("/api/v1/suppliers/$id", [], $theirs)->assertNotFound();
    }

    public function test_cashiers_cannot_see_suppliers(): void
    {
        $this->getJson('/api/v1/suppliers', $this->shop('cashier'))->assertForbidden();
    }
}
