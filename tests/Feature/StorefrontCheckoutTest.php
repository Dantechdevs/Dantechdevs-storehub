<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Location;
use App\Models\Product;
use App\Models\User;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\Concerns\GivesMpesaAccount;
use Tests\TestCase;

class StorefrontCheckoutTest extends TestCase
{
    use GivesMpesaAccount;
    use RefreshDatabase;

    private int $pushes = 0;

    /** Every prompt gets its own checkout id, like the real thing. */
    private function fakeMpesa(string $queryResult = '0', bool $promptWorks = true): void
    {
        config(['mpesa.key' => 'test', 'mpesa.secret' => 'test', 'mpesa.env' => 'sandbox',
            'mpesa.callback_secret' => 's3cret', 'mpesa.callback_url' => 'https://example.test']);
        $this->pushes = 0;
        Http::fake([
            '*oauth*' => Http::response(['access_token' => 't']),
            '*processrequest' => fn () => $promptWorks
                ? Http::response(['ResponseCode' => '0', 'CheckoutRequestID' => 'ws_'.++$this->pushes])
                : Http::response(['ResponseCode' => '1', 'errorMessage' => 'down']),
            '*query' => Http::response(['ResultCode' => $queryResult, 'ResultDesc' => 'x']),
        ]);
    }

    /** @return array{0: Business, 1: Product, 2: User} */
    private function store(string $slug = 'shop', int $stock = 10): array
    {
        $owner = User::factory()->create();
        $business = Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE', 'currency_code' => 'KES']);
        $business->forceFill(['status' => 'active'])->save();
        $owner->businesses()->attach($business, ['role' => 'owner']);

        Tenant::set($business->id);
        $this->mpesaAccount();
        $location = Location::create(['name' => 'Main']);
        $product = Product::create(['name' => 'Soap', 'sku' => 'SOAP', 'cost_price' => 100, 'selling_price' => 150]);
        // "return" is a movement type the order code already uses to put stock back, so it is a safe way to seed stock.
        app(StockService::class)->move($location->id, $product->id, $stock, 'return', $owner->id, 'test-seed');
        Tenant::forget();

        return [$business, $product, $owner];
    }

    private function cartWith(string $slug, int $productId, int $quantity = 2): string
    {
        $token = $this->postJson("/api/v1/stores/$slug/cart")->assertCreated()->json('data.token');
        $this->postJson("/api/v1/stores/$slug/cart/items", ['product_id' => $productId, 'quantity' => $quantity],
            ['X-Cart-Token' => $token])->assertOk();

        return $token;
    }

    private function checkout(string $slug, string $token, array $extra = [])
    {
        return $this->postJson("/api/v1/stores/$slug/checkout", $extra + [
            'name' => 'Amina', 'phone' => '0712 345 678', 'address_line' => 'Moi Avenue 12', 'town' => 'Nairobi',
        ], ['X-Cart-Token' => $token]);
    }

    private function stockOf(int $productId): int
    {
        return (int) DB::table('inventories')->where('product_id', $productId)->sum('quantity');
    }

    public function test_a_guest_can_buy_and_pay_with_mpesa(): void
    {
        $this->fakeMpesa('0');
        [$business, $product] = $this->store();
        $token = $this->cartWith('shop', $product->id, 2);
        $h = ['X-Cart-Token' => $token];

        $this->getJson('/api/v1/stores/shop/cart', $h)->assertOk()
            ->assertJsonPath('data.subtotal', '300.00')->assertJsonPath('data.items.0.in_stock', true);

        // The client sends a price of 1; the server ignores it.
        $response = $this->checkout('shop', $token, ['price' => 1])->assertCreated()
            ->assertJsonPath('data.order.total', '300.00')
            ->assertJsonPath('data.order.payment.status', 'pending')
            ->assertJsonPath('data.payment_error', null);
        $number = $response->json('data.order.order_number');

        $this->assertSame(8, $this->stockOf($product->id));
        $this->assertDatabaseHas('customers', ['business_id' => $business->id, 'phone' => '254712345678', 'name' => 'Amina']);
        $this->assertDatabaseHas('customer_addresses', ['address_line' => 'Moi Avenue 12', 'town' => 'Nairobi']);
        $this->assertDatabaseHas('orders', ['source' => 'storefront', 'delivery_address' => 'Moi Avenue 12, Nairobi']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'storefront.checkout', 'business_id' => $business->id]);

        $this->postJson('/api/v1/webhooks/mpesa/s3cret', ['Body' => ['stkCallback' => [
            'CheckoutRequestID' => 'ws_1', 'ResultCode' => 0,
            'CallbackMetadata' => ['Item' => [['Name' => 'Amount', 'Value' => 300], ['Name' => 'MpesaReceiptNumber', 'Value' => 'ABC123']]],
        ]]])->assertOk();

        $this->getJson("/api/v1/stores/shop/orders/$number", $h)->assertOk()
            ->assertJsonPath('data.payment_status', 'paid')->assertJsonPath('data.payment.status', 'success');
    }

    public function test_repeating_checkout_returns_the_same_order_and_takes_stock_once(): void
    {
        $this->fakeMpesa();
        [, $product] = $this->store();
        $token = $this->cartWith('shop', $product->id, 2);

        $first = $this->checkout('shop', $token)->assertCreated()->json('data.order.order_number');
        $this->checkout('shop', $token)->assertOk()->assertJsonPath('data.order.order_number', $first);

        $this->assertSame(8, $this->stockOf($product->id));
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('payment_transactions', 1);
    }

    public function test_a_cart_token_only_works_in_its_own_store(): void
    {
        $this->fakeMpesa();
        [, $product] = $this->store('shop');
        [, $otherProduct] = $this->store('other');
        $token = $this->cartWith('shop', $product->id);
        $h = ['X-Cart-Token' => $token];
        $number = $this->checkout('shop', $token)->assertCreated()->json('data.order.order_number');

        $this->getJson('/api/v1/stores/other/cart', $h)->assertNotFound();
        $this->getJson("/api/v1/stores/other/orders/$number", $h)->assertNotFound();
        $this->getJson("/api/v1/stores/shop/orders/$number")->assertNotFound();
        $this->getJson("/api/v1/stores/shop/orders/$number", ['X-Cart-Token' => str_repeat('a', 40)])->assertNotFound();

        $fresh = $this->postJson('/api/v1/stores/shop/cart')->json('data.token');
        $this->postJson('/api/v1/stores/shop/cart/items', ['product_id' => $otherProduct->id, 'quantity' => 1],
            ['X-Cart-Token' => $fresh])->assertNotFound();
    }

    public function test_an_empty_cart_cannot_check_out(): void
    {
        $this->fakeMpesa();
        $this->store();
        $token = $this->postJson('/api/v1/stores/shop/cart')->json('data.token');

        $this->checkout('shop', $token)->assertStatus(422);
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_not_enough_stock_creates_no_order(): void
    {
        $this->fakeMpesa();
        [, $product] = $this->store('shop', 1);
        $token = $this->cartWith('shop', $product->id, 2);

        $response = $this->checkout('shop', $token);

        $this->assertContains($response->status(), [409, 422]);
        $this->assertDatabaseCount('orders', 0);
        $this->assertSame(1, $this->stockOf($product->id));
        $this->assertDatabaseHas('carts', ['status' => 'open']);
    }

    public function test_an_order_is_kept_when_the_mpesa_prompt_cannot_start(): void
    {
        $this->fakeMpesa('0', promptWorks: false);
        [, $product] = $this->store();
        $token = $this->cartWith('shop', $product->id);

        $this->checkout('shop', $token)->assertCreated()
            ->assertJsonPath('data.payment_error', 'Could not reach M-Pesa. Check the settings and try again.');

        $this->assertDatabaseCount('orders', 1);
    }

    public function test_a_failed_payment_can_be_retried(): void
    {
        $this->fakeMpesa('1032');
        [, $product] = $this->store();
        $token = $this->cartWith('shop', $product->id);
        $h = ['X-Cart-Token' => $token];
        $number = $this->checkout('shop', $token)->assertCreated()->json('data.order.order_number');

        $this->postJson("/api/v1/stores/shop/orders/$number/verify", [], $h)->assertOk()
            ->assertJsonPath('data.payment.status', 'failed')->assertJsonPath('data.payment_status', 'unpaid');

        $this->postJson("/api/v1/stores/shop/orders/$number/pay", ['phone' => '0722 000 111'], $h)->assertStatus(202)
            ->assertJsonPath('data.payment.status', 'pending');
        $this->assertDatabaseCount('payment_transactions', 2);
    }

    public function test_an_overdue_store_stops_taking_orders(): void
    {
        $this->fakeMpesa();
        [$business, $product] = $this->store();
        $token = $this->cartWith('shop', $product->id);
        DB::table('subscription_invoices')->insert([
            'business_id' => $business->id, 'number' => 'INV-1', 'amount' => 1000, 'currency_code' => 'KES',
            'period_start' => now()->subMonths(3), 'period_end' => now()->subMonths(2), 'due_at' => now()->subDays(60),
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->checkout('shop', $token)->assertForbidden();
        $this->assertSame(10, $this->stockOf($product->id));
    }

    public function test_unpaid_orders_expire_and_give_stock_back(): void
    {
        $this->fakeMpesa('1032');
        [, $product] = $this->store();
        $this->checkout('shop', $this->cartWith('shop', $product->id, 3))->assertCreated();
        $this->assertSame(7, $this->stockOf($product->id));

        DB::table('orders')->update(['created_at' => now()->subHour()]);
        $this->artisan('storehub:expire-storefront-orders')->assertSuccessful();

        $this->assertDatabaseHas('orders', ['status' => 'cancelled']);
        $this->assertSame(10, $this->stockOf($product->id));
    }

    public function test_expiry_never_cancels_an_order_that_was_actually_paid(): void
    {
        $this->fakeMpesa('0');
        [, $product] = $this->store();
        $this->checkout('shop', $this->cartWith('shop', $product->id, 2))->assertCreated();

        DB::table('orders')->update(['created_at' => now()->subHour()]);
        $this->artisan('storehub:expire-storefront-orders')->assertSuccessful();

        $this->assertDatabaseHas('orders', ['status' => 'pending', 'payment_status' => 'paid']);
        $this->assertSame(8, $this->stockOf($product->id));
    }
}
