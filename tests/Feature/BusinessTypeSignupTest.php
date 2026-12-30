<?php
namespace Tests\Feature;

use App\Models\Business;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BusinessTypeSignupTest extends TestCase
{
    use RefreshDatabase;

    public function test_sign_up_sets_the_business_type_and_starter_categories(): void
    {
        $this->getJson('/api/v1/auth/business-types')->assertOk()->assertJsonFragment(['key' => 'fashion']);

        $body = ['name' => 'Amina', 'email' => 'amina@example.test', 'password' => 'Secret-12345',
            'password_confirmation' => 'Secret-12345', 'business_name' => 'Amina Styles', 'business_type' => 'nonsense'];
        $this->postJson('/api/v1/auth/register', $body)->assertStatus(422);
        $this->postJson('/api/v1/auth/register', ['business_type' => 'fashion'] + $body)->assertCreated();

        $business = Business::firstOrFail();
        $this->assertSame('fashion', $business->settings['shop_type']);
        $this->assertSame(count(config('shop_types.fashion.categories')),
            DB::table('categories')->where('business_id', $business->id)->count());
    }
}
