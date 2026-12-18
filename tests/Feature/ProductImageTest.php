<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductImageTest extends TestCase
{
    use RefreshDatabase;

    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    private function shop(string $slug): Business
    {
        return Business::create(['name' => $slug, 'slug' => $slug, 'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14)]);
    }

    private function login(string $role, Business $b): static
    {
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => $role]);
        Sanctum::actingAs($u);

        return $this->withHeader('X-Business-ID', (string) $b->id)->withHeader('Accept', 'application/json');
    }

    private function product(Business $b): Product
    {
        Tenant::set($b->id);
        $p = Product::create(['name' => 'Boot', 'sku' => 'B1', 'cost_price' => 5, 'selling_price' => 9]);
        Tenant::forget();

        return $p;
    }

    public function test_a_photo_is_stored_replaced_shown_on_the_store_and_removed(): void
    {
        Storage::fake('public');
        $b = $this->shop('a');
        $p = $this->product($b);
        $api = $this->login('owner', $b);
        $png = fn () => UploadedFile::fake()->createWithContent('p.png', base64_decode(self::PNG));

        $api->post("/api/v1/products/{$p->id}/image", ['image' => $png()])->assertOk();
        $api->post("/api/v1/products/{$p->id}/image", ['image' => $png()])->assertOk();
        $this->assertCount(1, Storage::disk('public')->files("products/{$b->id}"));
        $this->getJson('/api/v1/stores/a/products')->assertJsonPath('data.0.image_url', $p->fresh()->image_url);

        $api->delete("/api/v1/products/{$p->id}/image")->assertOk();
        $this->assertCount(0, Storage::disk('public')->files("products/{$b->id}"));
        $this->assertNull($p->fresh()->image_url);
    }

    public function test_bad_files_other_shops_and_sales_staff_are_refused(): void
    {
        Storage::fake('public');
        $a = $this->shop('a');
        $other = $this->shop('b');
        $theirs = $this->product($other);
        $mine = $this->product($a);

        $owner = $this->login('owner', $a);
        $owner->post("/api/v1/products/{$mine->id}/image", ['image' => UploadedFile::fake()->create('x.svg', 5, 'image/svg+xml')])->assertUnprocessable();
        $owner->post("/api/v1/products/{$theirs->id}/image", ['image' => UploadedFile::fake()->createWithContent('p.png', base64_decode(self::PNG))])->assertNotFound();

        $this->login('sales_attendant', $a)->post("/api/v1/products/{$mine->id}/image", ['image' => UploadedFile::fake()->createWithContent('p.png', base64_decode(self::PNG))])->assertForbidden();
    }
}
