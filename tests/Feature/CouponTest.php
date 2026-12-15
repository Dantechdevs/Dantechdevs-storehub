<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Coupon;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CouponTest extends TestCase
{
    use RefreshDatabase;

    private function business(string $name = 'Shop'): Business
    {
        return Business::create([
            'name' => $name, 'slug' => str($name)->slug().'-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
    }

    private function member(Business $b, string $role): User
    {
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);

        return $u;
    }

    private function as(User $u, Business $b): static
    {
        Sanctum::actingAs($u);

        return $this->withHeader('X-Business-ID', (string) $b->id);
    }

    private function coupon(Business $b, array $attrs = []): Coupon
    {
        Tenant::set($b->id);
        try {
            return Coupon::create($attrs + ['code' => 'SAVE10', 'type' => 'percent', 'value' => 10]);
        } finally {
            Tenant::forget();
        }
    }

    public function test_owner_creates_updates_and_deletes_coupons(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');

        $id = $this->as($owner, $b)->postJson('/api/v1/coupons', ['code' => 'save10', 'type' => 'percent', 'value' => 10])
            ->assertCreated()->assertJsonPath('data.code', 'SAVE10')->json('data.id');

        $this->as($owner, $b)->postJson('/api/v1/coupons', ['code' => 'SAVE10', 'type' => 'fixed', 'value' => 50])->assertUnprocessable();
        $this->as($owner, $b)->postJson('/api/v1/coupons', ['code' => 'BIG', 'type' => 'percent', 'value' => 150])->assertUnprocessable();
        $this->as($owner, $b)->patchJson("/api/v1/coupons/$id", ['active' => false])->assertOk()->assertJsonPath('data.active', false);
        $this->as($owner, $b)->deleteJson("/api/v1/coupons/$id")->assertNoContent();
    }

    public function test_sales_staff_can_check_but_not_manage(): void
    {
        $b = $this->business();
        $clerk = $this->member($b, 'sales_attendant');
        $this->coupon($b);

        $this->as($clerk, $b)->postJson('/api/v1/coupons', ['code' => 'X1X', 'type' => 'fixed', 'value' => 5])->assertForbidden();
        $this->as($clerk, $b)->getJson('/api/v1/coupons')->assertForbidden();
        $this->as($clerk, $b)->postJson('/api/v1/coupons/check', ['code' => 'save10', 'subtotal' => 1000])
            ->assertOk()->assertJsonPath('data.discount', '100.00')->assertJsonPath('data.total', '900.00');
    }

    public function test_the_rules_are_enforced(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $this->coupon($b, ['code' => 'OLD', 'expires_at' => now()->subDay()]);
        $this->coupon($b, ['code' => 'SOON', 'starts_at' => now()->addDay()]);
        $this->coupon($b, ['code' => 'OFF', 'active' => false]);
        $this->coupon($b, ['code' => 'BIGSPEND', 'min_order' => 5000]);
        $this->coupon($b, ['code' => 'USEDUP', 'max_uses' => 1]);
        app('db')->table('coupons')->where('code', 'USEDUP')->update(['used_count' => 1]);
        $this->coupon($b, ['code' => 'FIVE', 'type' => 'fixed', 'value' => 5000]);

        foreach (['OLD', 'SOON', 'OFF', 'BIGSPEND', 'USEDUP', 'NOPE'] as $code) {
            $this->as($owner, $b)->postJson('/api/v1/coupons/check', ['code' => $code, 'subtotal' => 1000])
                ->assertUnprocessable()->assertJsonValidationErrors('coupon_code');
        }
        // A fixed discount is capped at the order value.
        $this->as($owner, $b)->postJson('/api/v1/coupons/check', ['code' => 'FIVE', 'subtotal' => 1000])
            ->assertOk()->assertJsonPath('data.discount', '1000.00')->assertJsonPath('data.total', '0.00');
    }

    public function test_coupons_are_isolated_between_businesses(): void
    {
        $a = $this->business('A shop');
        $b = $this->business('B shop');
        $ownerA = $this->member($a, 'owner');
        $foreign = $this->coupon($b, ['code' => 'THEIRS']);

        $this->as($ownerA, $a)->postJson('/api/v1/coupons/check', ['code' => 'THEIRS', 'subtotal' => 1000])->assertUnprocessable();
        $this->as($ownerA, $a)->patchJson("/api/v1/coupons/{$foreign->id}", ['active' => false])->assertNotFound();
        $this->as($ownerA, $a)->getJson('/api/v1/coupons')->assertOk()->assertJsonCount(0, 'data');
        // The same code can exist in two businesses.
        $this->as($ownerA, $a)->postJson('/api/v1/coupons', ['code' => 'THEIRS', 'type' => 'fixed', 'value' => 5])->assertCreated();
    }
}
