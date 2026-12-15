<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\SubscriptionPayment;
use App\Models\User;
use App\Services\DarajaClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Mockery\MockInterface;
use Tests\TestCase;

class SubscriptionPaymentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['mpesa.callback_secret' => 's3cret', 'mpesa.callback_url' => 'https://example.test']);
    }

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

    /** An invoice long overdue, so the account is restricted. */
    private function invoice(Business $b, array $over = []): int
    {
        return DB::table('subscription_invoices')->insertGetId($over + [
            'business_id' => $b->id, 'number' => 'INV-'.$b->id.'-'.uniqid(), 'amount' => 1000, 'currency_code' => 'KES',
            'period_start' => now()->subMonths(2), 'period_end' => now()->subMonth(), 'due_at' => now()->subDays(30),
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function daraja(?array $queryAnswer, int $queries = 1): void
    {
        $this->mock(DarajaClient::class, function (MockInterface $m) use ($queryAnswer, $queries) {
            $n = 0;
            $m->shouldReceive('push')->andReturnUsing(function () use (&$n) { return 'ws_CO_'.++$n; });
            $queries > 0 ? $m->shouldReceive('query')->times($queries)->andReturn($queryAnswer) : $m->shouldReceive('query')->never();
        });
    }

    private function callbackPayload(float $amount = 1000, string $receipt = 'QWE1RTY2UI'): array
    {
        return ['Body' => ['stkCallback' => ['CheckoutRequestID' => 'ws_CO_1', 'ResultCode' => 0, 'CallbackMetadata' => ['Item' => [
            ['Name' => 'Amount', 'Value' => $amount], ['Name' => 'MpesaReceiptNumber', 'Value' => $receipt],
        ]]]]];
    }

    public function test_an_overdue_owner_can_start_a_payment_with_the_subscription_callback(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $invoice = $this->invoice($b);
        $number = DB::table('subscription_invoices')->where('id', $invoice)->value('number');

        $this->mock(DarajaClient::class, fn (MockInterface $m) => $m->shouldReceive('push')->once()
            ->withArgs(fn (...$a) => $a[0] === '254712345678' && $a[1] === 1000 && $a[2] === $number
                && $a[3] === 'Subscription' && str_contains($a[4], 'mpesa-subscription'))
            ->andReturn('ws_CO_1'));

        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712 345 678'])
            ->assertCreated()->assertJsonPath('data.status', 'pending');   // not 402, even though the account is restricted

        $this->assertDatabaseHas('subscription_payments', ['invoice_id' => $invoice, 'checkout_request_id' => 'ws_CO_1']);
    }

    public function test_verifying_a_successful_payment_marks_the_invoice_paid(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $invoice = $this->invoice($b);
        $this->daraja(['ok' => true, 'text' => 'Success']);

        $id = $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->json('data.id');
        $this->as($owner, $b)->postJson("/api/v1/subscription/payments/$id/verify")
            ->assertOk()->assertJsonPath('data.status', 'success');

        $this->assertNotNull(DB::table('subscription_invoices')->where('id', $invoice)->value('paid_at'));
        $this->assertDatabaseHas('audit_logs', ['action' => 'subscription.paid', 'business_id' => $b->id]);
    }

    public function test_a_failed_payment_leaves_the_invoice_unpaid_and_can_be_retried(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $invoice = $this->invoice($b);
        $this->daraja(['ok' => false, 'text' => 'Request cancelled by user']);

        $id = $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->json('data.id');
        $this->as($owner, $b)->postJson("/api/v1/subscription/payments/$id/verify")->assertJsonPath('data.status', 'failed');

        $this->assertNull(DB::table('subscription_invoices')->where('id', $invoice)->value('paid_at'));
        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->assertCreated();
    }

    public function test_a_real_callback_settles_the_invoice_once(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $invoice = $this->invoice($b);
        $this->daraja(['ok' => true, 'text' => 'Success'], 1);   // the replay must not ask M-Pesa again

        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->assertCreated();

        $this->postJson('/api/v1/webhooks/mpesa-subscription/s3cret', $this->callbackPayload())->assertOk();
        $this->postJson('/api/v1/webhooks/mpesa-subscription/s3cret', $this->callbackPayload())->assertOk();   // duplicate callback

        $row = DB::table('subscription_invoices')->where('id', $invoice)->first();
        $this->assertNotNull($row->paid_at);
        $this->assertSame('QWE1RTY2UI', $row->reference);
        $this->assertSame(1, SubscriptionPayment::withoutGlobalScopes()->where('status', 'success')->count());
        $this->assertSame(1, DB::table('audit_logs')->where('action', 'subscription.paid')->count());
    }

    public function test_a_forged_success_callback_does_not_pay_anything(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $invoice = $this->invoice($b);
        $this->daraja(['ok' => false, 'text' => 'Not paid']);   // M-Pesa itself says no

        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->assertCreated();
        $this->postJson('/api/v1/webhooks/mpesa-subscription/s3cret', $this->callbackPayload())->assertOk();

        $this->assertNull(DB::table('subscription_invoices')->where('id', $invoice)->value('paid_at'));
        $this->assertSame('failed', DB::table('subscription_payments')->value('status'));
    }

    public function test_the_callback_needs_the_secret(): void
    {
        $this->postJson('/api/v1/webhooks/mpesa-subscription/wrong', $this->callbackPayload())->assertNotFound();
        config(['mpesa.callback_secret' => '']);
        $this->postJson('/api/v1/webhooks/mpesa-subscription/', $this->callbackPayload())->assertNotFound();
    }

    public function test_a_callback_with_the_wrong_amount_does_not_store_its_receipt(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $invoice = $this->invoice($b);
        $this->daraja(['ok' => true, 'text' => 'Success']);

        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->assertCreated();
        $this->postJson('/api/v1/webhooks/mpesa-subscription/s3cret', $this->callbackPayload(1))->assertOk();

        $this->assertNull(DB::table('subscription_payments')->value('receipt'));
        $this->assertStringStartsWith('SP-', (string) DB::table('subscription_invoices')->where('id', $invoice)->value('reference'));
    }

    public function test_only_the_owner_pays_and_only_their_own_invoices(): void
    {
        $a = $this->business('A shop');
        $b = $this->business('B shop');
        $ownerA = $this->member($a, 'owner');
        $managerA = $this->member($a, 'manager');
        $theirs = $this->invoice($b);
        $mine = $this->invoice($a);
        $this->daraja(null, 0);

        $this->as($managerA, $a)->postJson("/api/v1/subscription/invoices/$mine/pay", ['phone' => '0712345678'])->assertForbidden();
        $this->as($ownerA, $a)->postJson("/api/v1/subscription/invoices/$theirs/pay", ['phone' => '0712345678'])->assertNotFound();
        $this->as($managerA, $a)->getJson('/api/v1/subscription/payments')->assertOk();
    }

    public function test_bad_requests_are_refused_before_calling_mpesa(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $paid = $this->invoice($b, ['paid_at' => now(), 'period_start' => now()->subMonths(5)]);
        $usd = $this->invoice($b, ['currency_code' => 'UGX', 'period_start' => now()->subMonths(4)]);
        $cents = $this->invoice($b, ['amount' => 1000.50, 'period_start' => now()->subMonths(3)]);
        $this->mock(DarajaClient::class, fn (MockInterface $m) => $m->shouldReceive('push')->never());

        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$paid/pay", ['phone' => '0712345678'])->assertUnprocessable();
        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$usd/pay", ['phone' => '0712345678'])->assertUnprocessable();
        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$cents/pay", ['phone' => '0712345678'])->assertUnprocessable();
        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$cents/pay", ['phone' => '12345'])->assertUnprocessable();
    }

    public function test_a_second_payment_cannot_start_while_one_is_pending(): void
    {
        $b = $this->business();
        $owner = $this->member($b, 'owner');
        $invoice = $this->invoice($b);
        $this->daraja(null, 0);

        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->assertCreated();
        $this->as($owner, $b)->postJson("/api/v1/subscription/invoices/$invoice/pay", ['phone' => '0712345678'])->assertUnprocessable();
    }

    public function test_the_scheduler_settles_payments_that_never_got_a_callback(): void
    {
        $b = $this->business();
        $invoice = $this->invoice($b);
        DB::table('subscription_payments')->insert([
            'business_id' => $b->id, 'invoice_id' => $invoice, 'phone' => '254712345678', 'amount' => 1000,
            'status' => 'pending', 'checkout_request_id' => 'ws_CO_9',
            'created_at' => now()->subMinutes(5), 'updated_at' => now()->subMinutes(5),
        ]);
        $this->daraja(['ok' => true, 'text' => 'Success']);

        $this->artisan('storehub:reconcile-subscription-payments')->assertSuccessful();

        $this->assertNotNull(DB::table('subscription_invoices')->where('id', $invoice)->value('paid_at'));
    }
}
