<?php
namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SettingsProfileTest extends TestCase
{
    use RefreshDatabase;

    private function owner(): Business
    {
        $b = Business::create([
            'name' => 'Shop', 'slug' => 'shop', 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
        $u = User::factory()->create();
        $b->users()->attach($u->id, ['role' => 'owner']);
        Sanctum::actingAs($u);
        $this->withHeader('X-Business-ID', (string) $b->id);

        return $b;
    }

    public function test_extra_settings_are_saved_merged_and_shown_on_the_store(): void
    {
        $this->owner();

        $this->putJson('/api/v1/settings', ['settings' => ['brand_colour' => '#0f766e']])->assertOk();
        $this->putJson('/api/v1/settings', ['settings' => [
            'whatsapp' => '+254712345678',
            'hours' => ['mon' => ['closed' => false, 'open' => '08:00', 'close' => '18:00']],
            'unknown' => 'dropped',
        ]])->assertOk()->assertJsonPath('data.settings.brand_colour', '#0f766e');

        $this->getJson('/api/v1/stores/shop')->assertOk()
            ->assertJsonPath('data.settings.whatsapp', '+254712345678')
            ->assertJsonPath('data.settings.hours.mon.open', '08:00')
            ->assertJsonMissingPath('data.settings.unknown');
    }

    public function test_bad_values_are_rejected(): void
    {
        $this->owner();

        $this->putJson('/api/v1/settings', ['settings' => ['brand_colour' => 'red', 'instagram' => 'javascript:alert(1)']])
            ->assertUnprocessable()->assertJsonValidationErrors(['settings.brand_colour', 'settings.instagram']);
    }

    public function test_logo_upload_accepts_images_only(): void
    {
        Storage::fake('public');
        $b = $this->owner();

        $this->post('/api/v1/settings/logo', ['logo' => UploadedFile::fake()->create('x.svg', 5, 'image/svg+xml')], ['Accept' => 'application/json'])
            ->assertUnprocessable();

        // A real 1x1 PNG, so the test does not need the GD extension.
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $this->post('/api/v1/settings/logo', ['logo' => UploadedFile::fake()->createWithContent('logo.png', $png)], ['Accept' => 'application/json'])
            ->assertOk();

        $this->assertCount(1, Storage::disk('public')->files("logos/{$b->id}"));
    }
}
