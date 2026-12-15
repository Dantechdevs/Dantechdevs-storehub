<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Location;
use App\Models\Product;
use App\Models\User;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CouponOrderTest extends TestCase
{
    use RefreshDatabase;

    private Business $biz;
    private User $owner;
    private int $locationId;
    private int $productId;

    protected function setUp(): void
    {
        parent::setUp();
        $this->biz = Business::create([
            'name' => 'Shop', 'slug' => 'shop-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
        $this->owner = User::factory()->create();
        $this->biz->users()->attach($this->owner->id, ['role' => 'owner']);

        Tenant::set($this->biz->id);
        try {
            $this->locationId = Location::create(['name' => 'Main'])->id;
            $category = Category::create(['name' => 'General']);
            $this->productId = Product::create([
                'category_id' => $category->id, 'name' => 'Shirt', 'sku' => 'SH-1',
                'cost_price' => 60, 'selling_price' => 100,
            ])->id;
            app(StockService::class)->move($this->locationId, $this->productId, 10, 'return', $this->owner->id, 'test-seed');
        } finally {
            Tenant::forget();
        }
    }

    private function coupon(array $attrs = []): Coupon
    {
        Tenant::set($this->biz->id);
        try {
            return Coupon::create($attrs + ['code' => 'SAVE10', 'type' => 'percent', 'value' => 10]);
        } finally {
            Tenant::forget();
        }
    }

    private function order(string $key, ?string $coupon = 'SAVE10', int $qty = 2)
    {
        Sanctum::actingAs($this->owner);

        return $this->withHeaders(['X-Business-ID' => (string) $this->biz->id, 'Idempotency-Key' => $key])
            ->postJson('/api/v1/orders', [
                'location_id' => $this->locationId,
                'coupon_code' => $coupon,
                'items' => [['product_id' => $this->productId, 'quantity' => $qty]],
            ]);
    }

    public function test_discount_is_worked_out_by_the_server(): void
    {
        $c = $this->coupon();

        $this->order('k1')->assertCreated()
            ->assertJsonPath('data.subtotal', '200.00')
            ->assertJsonPath('data.discount_total', '20.00')
            ->assertJsonPath('data.total', '180.00')
            ->assertJsonPath('data.coupon_code', 'SAVE10');

        $this->assertSame(1, $c->fresh()->used_count);
        $this->assertDatabaseCount('coupon_redemptions', 1);
    }

    public function test_an_order_without_a_coupon_is_unchanged(): void
    {
        $this->order('k1', null)->assertCreated()
            ->assertJsonPath('data.total', '200.00')->assertJsonPath('data.discount_total', '0.00');
    }

    public function test_a_bad_coupon_creates_no_order_and_takes_no_stock(): void
    {
        $this->order('k1', 'NOPE')->assertUnprocessable()->assertJsonValidationErrors('coupon_code');

        $this->assertSame(0, DB::table('orders')->count());
        $this->assertSame(10, (int) DB::table('inventories')->where('product_id', $this->productId)->sum('quantity'));
    }

    public function test_max_uses_is_enforced_and_cancelling_gives_the_use_back(): void
    {
        $c = $this->coupon(['max_uses' => 1]);

        $id = $this->order('k1')->assertCreated()->json('data.id');
        $this->order('k2')->assertUnprocessable();               // the one use is taken
        $this->assertSame(1, $c->fresh()->used_count);

        Sanctum::actingAs($this->owner);
        $this->withHeader('X-Business-ID', (string) $this->biz->id)->postJson("/api/v1/orders/$id/cancel")->assertOk();
        $this->assertSame(0, $c->fresh()->used_count);

        $this->order('k3')->assertCreated();                    // usable again
        $this->assertSame(1, $c->fresh()->used_count);
    }

    public function test_repeating_an_idempotency_key_does_not_use_the_coupon_twice(): void
    {
        $c = $this->coupon();

        $this->order('same')->assertCreated();
        $this->order('same')->assertOk();

        $this->assertSame(1, $c->fresh()->used_count);
    }
}
