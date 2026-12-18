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
use ZipArchive;

class ProductImageImportTest extends TestCase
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

    private function product(Business $b, string $name, ?string $sku): Product
    {
        Tenant::set($b->id);
        $p = Product::create(['name' => $name, 'sku' => $sku, 'cost_price' => 5, 'selling_price' => 9]);
        Tenant::forget();

        return $p;
    }

    /** @param array<string,string> $files name => bytes */
    private function zip(array $files): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'z');
        $z = new ZipArchive();
        $z->open($path, ZipArchive::OVERWRITE);
        foreach ($files as $name => $bytes) {
            $z->addFromString($name, $bytes);
        }
        $z->close();

        return new UploadedFile($path, 'photos.zip', 'application/zip', null, true);
    }

    public function test_preview_changes_nothing_then_commit_attaches_by_sku_and_reports_the_rest(): void
    {
        Storage::fake('public');
        $b = $this->shop('a');
        $watch = $this->product($b, 'Gold Watch', 'WCH-001');
        $this->product($b, 'Boot', 'B1');
        $api = $this->login('owner', $b);
        $png = base64_decode(self::PNG);

        $zip = fn () => $this->zip([
            'wch-001.PNG' => $png,           // SKU match, different case
            'nothing.png' => $png,           // no product
            'notes.txt' => 'hello',          // not a photo
            'B1.jpg' => 'not an image',      // matches a product, but is not really an image
            '__MACOSX/._wch-001.png' => $png,
            '../../evil/B1.png' => $png,     // path tricks: only the file name is used
        ]);

        $preview = $api->post('/api/v1/products/images/import', ['zip' => $zip()])->assertOk();
        $preview->assertJsonPath('data.committed', false)->assertJsonPath('data.summary.attached', 2)
            ->assertJsonPath('data.summary.unmatched', 1)->assertJsonPath('data.summary.rejected', 2);
        $this->assertNull($watch->fresh()->image_url);
        $this->assertSame([], Storage::disk('public')->allFiles());

        $api->post('/api/v1/products/images/import', ['zip' => $zip(), 'commit' => 1])->assertOk()->assertJsonPath('data.committed', true);
        $this->assertNotNull($watch->fresh()->image_url);
        $this->assertCount(2, Storage::disk('public')->allFiles());
        foreach (Storage::disk('public')->allFiles() as $f) {
            $this->assertStringStartsWith('products/'.$b->id.'/', $f);
        }
    }

    public function test_existing_photos_are_kept_unless_replacing_is_chosen(): void
    {
        Storage::fake('public');
        $b = $this->shop('a');
        $p = $this->product($b, 'Boot', 'B1');
        $api = $this->login('owner', $b);
        $zip = fn () => $this->zip(['B1.png' => base64_decode(self::PNG)]);

        $api->post('/api/v1/products/images/import', ['zip' => $zip(), 'commit' => 1])->assertOk();
        $first = $p->fresh()->image_url;

        $api->post('/api/v1/products/images/import', ['zip' => $zip(), 'commit' => 1])->assertOk()->assertJsonPath('data.summary.skipped', 1);
        $this->assertSame($first, $p->fresh()->image_url);

        $api->post('/api/v1/products/images/import', ['zip' => $zip(), 'commit' => 1, 'replace_existing' => 1])->assertOk();
        $this->assertNotSame($first, $p->fresh()->image_url);
        $this->assertCount(1, Storage::disk('public')->allFiles());   // old file removed
    }

    public function test_never_touches_another_shops_products_and_needs_a_staff_role(): void
    {
        Storage::fake('public');
        $mine = $this->shop('a');
        $theirs = $this->shop('b');
        $other = $this->product($theirs, 'Boot', 'B1');
        $zip = fn () => $this->zip(['B1.png' => base64_decode(self::PNG)]);

        $this->login('owner', $mine)->post('/api/v1/products/images/import', ['zip' => $zip(), 'commit' => 1])
            ->assertOk()->assertJsonPath('data.summary.unmatched', 1);
        $this->assertNull($other->fresh()->image_url);

        $this->login('sales_attendant', $mine)->post('/api/v1/products/images/import', ['zip' => $zip()])->assertForbidden();
    }

    public function test_only_a_zip_is_accepted(): void
    {
        $b = $this->shop('a');
        $this->login('owner', $b)->post('/api/v1/products/images/import', ['zip' => UploadedFile::fake()->create('x.exe', 5)])->assertUnprocessable();
    }

    public function test_export_returns_every_photo_named_by_sku(): void
    {
        Storage::fake('public');
        $b = $this->shop('a');
        $this->product($b, 'Boot', 'B1');
        $api = $this->login('owner', $b);

        $api->get('/api/v1/products/images/export')->assertNotFound();   // nothing to export yet

        $api->post('/api/v1/products/images/import', ['zip' => $this->zip(['B1.png' => base64_decode(self::PNG)]), 'commit' => 1])->assertOk();
        $res = $api->get('/api/v1/products/images/export')->assertOk();

        $z = new ZipArchive();
        $this->assertTrue($z->open($res->baseResponse->getFile()->getPathname()) === true);
        $this->assertSame(1, $z->numFiles);
        $this->assertMatchesRegularExpression('/^b1\.(webp|png)$/', $z->getNameIndex(0));
    }
}
