<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubscriptionTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $slug): array
    {
        $user = User::factory()->create();
        $business = Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
        $user->businesses()->attach($business, ['role' => 'owner']);

        return [$user, $business, ['X-Business-ID' => $business->id]];
    }

    public function test_bills_in_arrears_restricts_then_restores(): void
    {
        [$user, $business, $h] = $this->shop('a');
        Sanctum::actingAs($user);

        $this->artisan('billing:run')->assertExitCode(0);
        $this->assertDatabaseCount('subscription_invoices', 0);

        $this->travel(46)->days();
        $this->artisan('billing:run')->assertExitCode(0);
        $this->artisan('billing:run')->assertExitCode(0);
        $this->assertDatabaseCount('subscription_invoices', 1);
        $this->assertDatabaseHas('subscription_invoices', ['amount' => 1000]);
        $this->postJson('/api/v1/categories', ['name' => 'In grace'], $h)->assertCreated();

        $this->travel(15)->days();
        $this->postJson('/api/v1/categories', ['name' => 'Blocked'], $h)->assertStatus(402);
        $this->getJson('/api/v1/products', $h)->assertOk();

        $number = $this->getJson('/api/v1/subscription/invoices', $h)->json('data.0.number');
        $this->artisan("billing:paid $number QWE123")->assertExitCode(0);
        $this->postJson('/api/v1/categories', ['name' => 'Back'], $h)->assertCreated();
    }

    public function test_invoices_are_private(): void
    {
        $this->shop('a');
        [$other, , $h] = $this->shop('b');
        $this->travel(46)->days();
        $this->artisan('billing:run')->assertExitCode(0);

        Sanctum::actingAs($other);
        $this->assertDatabaseCount('subscription_invoices', 2);
        $this->getJson('/api/v1/subscription/invoices', $h)->assertJsonCount(1, 'data');
    }
}
