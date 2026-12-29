<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Location;
use App\Models\Order;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\GivesMpesaAccount;
use Tests\TestCase;

class PaymentTest extends TestCase
{
    use GivesMpesaAccount;
    use RefreshDatabase;

    private function payOrder(string $queryResult): array
    {
        config(['mpesa.key' => 'test', 'mpesa.secret' => 'test', 'mpesa.env' => 'sandbox', 'mpesa.callback_secret' => 's3cret', 'mpesa.callback_url' => 'https://example.test']);
        Http::fake([
            '*oauth*' => Http::response(['access_token' => 't']),
            '*processrequest' => Http::response(['ResponseCode' => '0', 'CheckoutRequestID' => 'ws_1']),
            '*query' => Http::response(['ResultCode' => $queryResult, 'ResultDesc' => 'x']),
        ]);
        $user = User::factory()->create();
        $business = Business::create(['name' => 'a', 'slug' => 'a', 'country_code' => 'KE', 'currency_code' => 'KES']);
        $user->businesses()->attach($business, ['role' => 'owner']);
        Tenant::set($business->id);
        $this->mpesaAccount();
        $order = Order::create(['location_id' => Location::create(['name' => 'Main'])->id, 'order_number' => 'ORD-1',
            'idempotency_key' => 'k', 'currency_code' => 'KES', 'total' => 180]);
        Tenant::forget();

        Sanctum::actingAs($user);
        $h = ['X-Business-ID' => $business->id];
        $this->postJson("/api/v1/orders/{$order->id}/pay", ['phone' => '0712345678'], $h)->assertStatus(202);

        return [$business, $order->id, $h];
    }

    private function sendCallback(string $secret = 's3cret')
    {
        return $this->postJson("/api/v1/webhooks/mpesa/$secret", ['Body' => ['stkCallback' => [
            'CheckoutRequestID' => 'ws_1', 'ResultCode' => 0,
            'CallbackMetadata' => ['Item' => [['Name' => 'Amount', 'Value' => 180], ['Name' => 'MpesaReceiptNumber', 'Value' => 'ABC123']]],
        ]]]);
    }

    private function statusOf(Business $business, int $orderId): string
    {
        Tenant::set($business->id);
        $status = Order::findOrFail($orderId)->payment_status;
        Tenant::forget();

        return $status;
    }

    public function test_verified_callback_pays_once(): void
    {
        [$business, $id, $h] = $this->payOrder('0');
        $this->postJson("/api/v1/orders/$id/cancel", [], $h)->assertStatus(422);
        $this->sendCallback('wrong')->assertNotFound();
        $this->sendCallback()->assertOk();
        $this->sendCallback()->assertOk();

        $this->assertSame('paid', $this->statusOf($business, $id));
        $this->assertDatabaseCount('payment_transactions', 1);
    }

    public function test_forged_success_is_not_trusted(): void
    {
        [$business, $id] = $this->payOrder('1032');
        $this->sendCallback()->assertOk();

        $this->assertSame('unpaid', $this->statusOf($business, $id));
        $this->assertDatabaseHas('payment_transactions', ['status' => 'failed']);
    }
}
