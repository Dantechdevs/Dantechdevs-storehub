<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class IndustryHubTest extends TestCase
{
    use RefreshDatabase;

    public function test_each_industry_demo_reports_its_own_hub(): void
    {
        $this->assertCount(6, collect(config('shop_types'))->filter(fn ($s) => isset($s['hub'])));

        foreach (collect(config('shop_types'))->filter(fn ($s) => isset($s['hub'])) as $type => $shop) {
            $this->artisan('storehub:demo', ['email' => "$type@hub.test", '--type' => $type])->assertSuccessful();
            $this->app['auth']->forgetGuards();

            $data = $this->actingAs($user = User::where('email', "$type@hub.test")->firstOrFail(), 'sanctum')
                ->withHeader('X-Business-ID', (string) $user->businesses()->value('businesses.id'))
                ->getJson('/api/v1/my-store/hub')->assertOk()->json('data');

            $this->assertSame($shop['hub'], $data['hub']);
            $this->assertSame(8, collect($data['categories'])->sum('products'));
        }
    }
}

