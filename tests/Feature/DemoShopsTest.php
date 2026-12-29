<?php
namespace Tests\Feature;

use App\Models\Business;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DemoShopsTest extends TestCase
{
    use RefreshDatabase;

    public function test_each_other_shop_type_gets_its_own_demo_business(): void
    {
        $this->artisan('storehub:demo', ['--others' => true])->assertSuccessful();
        $this->artisan('storehub:demo', ['--others' => true])->assertSuccessful();

        $expected = count(config('shop_types')) - 1;
        $this->assertSame($expected, Business::count());
        $this->assertSame($expected * 8, DB::table('products')->whereNotNull('category_id')->count());
    }
}

