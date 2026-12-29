<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Location;
use App\Models\Order;
use App\Models\PaymentAccount;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PaymentAccountTest extends TestCase
{
    use RefreshDatabase;

    private function fakeMpesa(string $result = '0'): void
    {
        config(['mpesa.callback_secret' => 's3cret', 'mpesa.callback_url' => 'https://example.test']);
        $n = 0;
        Http::fake([
            '*oauth*' => Http::response(['access_token' => 't']),
            '*processrequest' => function () use (&$n) {
                return Http::response(['ResponseCode' => '0', 'CheckoutRequestID' => 'ws_'.++$n]);
            },
            '*query' => Http::response(['ResultCode' => $result, 'ResultDesc' => 'x']),
        ]);
    }

    private function shop(string $slug, string $role = 'owner'): array
    {
        $user = User::factory()->create();
        $business = Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE', 'currency_code' => 'KES']);
        $user->businesses()->attach($business, ['role' => $role]);

        return [$user, $business, ['X-Business-ID' => $business->id]];
    }

    private function details(array $extra = []): array
    {
        return $extra + ['account_type' => 'paybill', 'shortcode' => '600100', 'consumer_key' => 'my-key',
            'consumer_secret' => 'my-secret', 'passkey' => 'my-passkey', 'environment' => 'sandbox'];
    }

    private function setUpAccount(array $headers, array $extra = []): void
    {
        $this->putJson('/api/v1/payment-account', $this->details($extra), $headers)->assertOk();
        $this->postJson('/api/v1/payment-account/test', ['phone' => '0712345678'], $headers)->assertStatus(202);
        $this->postJson('/api/v1/payment-account/verify', [], $headers)->assertOk();
    }

    private function payNewOrder(Business $business, array $headers, string $number): void
    {
        Tenant::set($business->id);
        $order = Order::create(['location_id' => Location::firstOrCreate(['name' => 'Main'])->id, 'order_number' => $number,
            'idempotency_key' => $number, 'currency_code' => 'KES', 'total' => 100]);
        Tenant::forget();
        $this->postJson("/api/v1/orders/{$order->id}/pay", ['phone' => '0712345678'], $headers)->assertStatus(202);
    }

    public function test_secrets_are_encrypted_and_never_returned(): void
    {
        [$user, , $h] = $this->shop('a');
        Sanctum::actingAs($user);

        $body = $this->putJson('/api/v1/payment-account', $this->details(), $h)->assertOk()
            ->assertJsonPath('data.pending.shortcode', '600100')->assertJsonPath('data.active', null)->getContent();

        foreach (['my-key', 'my-secret', 'my-passkey'] as $secret) {
            $this->assertStringNotContainsString($secret, $body);
        }
        $this->assertNotSame('my-passkey', DB::table('payment_accounts')->value('passkey'));
    }

    public function test_only_the_owner_can_see_or_change_the_account(): void
    {
        [$user, , $h] = $this->shop('a', 'manager');
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/payment-account', $h)->assertForbidden();
        $this->putJson('/api/v1/payment-account', $this->details(), $h)->assertForbidden();
    }

    public function test_a_failed_test_payment_does_not_verify(): void
    {
        $this->fakeMpesa('1032');
        [$user, , $h] = $this->shop('a');
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/payment-account', $this->details(), $h)->assertOk();
        $this->postJson('/api/v1/payment-account/test', ['phone' => '0712345678'], $h)->assertStatus(202);
        $this->postJson('/api/v1/payment-account/verify', [], $h)->assertStatus(422);
        $this->assertDatabaseHas('payment_accounts', ['status' => 'pending']);
    }

    public function test_two_shops_are_paid_into_their_own_accounts(): void
    {
        $this->fakeMpesa();
        [$userA, $a, $ha] = $this->shop('a');
        [$userB, $b, $hb] = $this->shop('b');

        Sanctum::actingAs($userA);
        $this->setUpAccount($ha, ['shortcode' => '600100']);
        $this->payNewOrder($a, $ha, 'A-1');

        Sanctum::actingAs($userB);
        $this->getJson('/api/v1/payment-account', $hb)->assertOk()->assertJsonPath('data.active', null);
        $this->setUpAccount($hb, ['account_type' => 'till', 'shortcode' => '600200', 'till_number' => '555444']);
        $this->payNewOrder($b, $hb, 'B-1');

        Http::assertSent(fn ($r) => ($r['AccountReference'] ?? '') === 'A-1' && $r['BusinessShortCode'] === '600100'
            && $r['PartyB'] === '600100' && $r['TransactionType'] === 'CustomerPayBillOnline');
        Http::assertSent(fn ($r) => ($r['AccountReference'] ?? '') === 'B-1' && $r['BusinessShortCode'] === '600200'
            && $r['PartyB'] === '555444' && $r['TransactionType'] === 'CustomerBuyGoodsOnline');
    }

    public function test_new_details_replace_the_old_only_after_a_successful_test(): void
    {
        $this->fakeMpesa();
        [$user, $business, $h] = $this->shop('a');
        Sanctum::actingAs($user);
        $this->setUpAccount($h);
        $this->payNewOrder($business, $h, 'A-1');

        $this->putJson('/api/v1/payment-account', $this->details(['shortcode' => '600999']), $h)->assertOk()
            ->assertJsonPath('data.active.shortcode', '600100')->assertJsonPath('data.pending.shortcode', '600999');
        $this->postJson('/api/v1/payment-account/test', ['phone' => '0712345678'], $h)->assertStatus(202);
        $this->postJson('/api/v1/payment-account/verify', [], $h)->assertOk()
            ->assertJsonPath('data.active.shortcode', '600999');

        // The payment started before the change still belongs to the old account.
        Tenant::set($business->id);
        $old = PaymentAccount::where('shortcode', '600100')->value('id');
        Tenant::forget();
        $this->assertDatabaseHas('payment_transactions', ['payment_account_id' => $old]);
    }

    public function test_a_live_server_ignores_sandbox_accounts(): void
    {
        [, $business] = $this->shop('a');
        Tenant::set($business->id);
        PaymentAccount::create($this->details(['status' => 'verified']));
        $this->app->detectEnvironment(fn () => 'production');
        $this->assertNull(PaymentAccount::active());
        Tenant::forget();
    }
}
