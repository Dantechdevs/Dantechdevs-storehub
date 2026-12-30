<?php
namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Business;
use App\Models\SalonService;
use App\Models\SalonStylist;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OnlineBookingTest extends TestCase
{
    use RefreshDatabase;

    private int $service;
    private int $stylist;

    private function salon(string $type = 'salon'): Business
    {
        // Monday 1 March 2027, 08:00 in Nairobi.
        $this->travelTo('2027-03-01 05:00:00');
        $b = Business::create([
            'name' => 'Salon', 'slug' => 'salon-'.uniqid(), 'country_code' => 'KE',
            'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
        ]);
        $b->forceFill(['status' => 'active'])->save();
        $b->update(['settings' => ['shop_type' => $type, 'hours' => [
            'mon' => ['closed' => false, 'open' => '09:00', 'close' => '12:00'],
            'tue' => ['closed' => true, 'open' => null, 'close' => null],
        ]]]);
        Tenant::set($b->id);
        $this->service = SalonService::create(['name' => 'Braids', 'duration_minutes' => 90, 'price' => 1500])->id;
        $this->stylist = SalonStylist::create(['name' => 'Amina'])->id;
        Tenant::forget();

        return $b;
    }

    private function times(Business $b, string $date): array
    {
        return $this->getJson("/api/v1/stores/{$b->slug}/salon/times?service_id={$this->service}&stylist_id={$this->stylist}&date=$date")
            ->assertOk()->json('data');
    }

    private function book(Business $b, string $time, string $phone = '0712345678', string $date = '2027-03-01')
    {
        return $this->postJson("/api/v1/stores/{$b->slug}/appointments", [
            'service_id' => $this->service, 'stylist_id' => $this->stylist, 'date' => $date, 'time' => $time,
            'name' => 'Wanjiru', 'phone' => $phone,
        ]);
    }

    public function test_only_free_times_inside_opening_hours_can_be_booked(): void
    {
        $b = $this->salon();
        $this->assertSame(['09:00', '09:30', '10:00', '10:30'], $this->times($b, '2027-03-01'));
        $this->assertSame([], $this->times($b, '2027-03-02'));   // closed
        $this->assertSame([], $this->times($b, '2027-02-22'));   // past
        $this->assertSame([], $this->times($b, '2027-06-07'));   // too far ahead

        $this->book($b, '09:00')->assertCreated()->assertJsonPath('data.stylist', 'Amina')
            ->assertJsonMissingPath('data.customer_phone');
        $this->assertSame(['10:30'], $this->times($b, '2027-03-01'));
        $this->book($b, '09:30', '0722000000')->assertStatus(422);
        $this->book($b, '11:00', '0722000000')->assertStatus(422);   // would run past closing

        $saved = Appointment::withoutGlobalScope('business')->sole();
        $this->assertSame('Booked online', $saved->note);
        $this->assertSame('2027-03-01 06:00:00', $saved->starts_at->format('Y-m-d H:i:s'));
    }

    public function test_one_phone_cannot_fill_the_diary(): void
    {
        $b = $this->salon();
        foreach (['2027-03-01', '2027-03-08', '2027-03-15'] as $date) {
            $this->book($b, '09:00', '0712345678', $date)->assertCreated();
        }
        $this->book($b, '09:00', '+254712345678', '2027-03-22')->assertStatus(422);
    }

    public function test_other_shop_types_and_other_shops_items_are_refused(): void
    {
        $other = $this->salon('general');
        $this->getJson("/api/v1/stores/{$other->slug}/salon")->assertNotFound();

        $mine = $this->salon();
        [$service, $stylist] = [$this->service, $this->stylist];
        $theirs = $this->salon();
        [$this->service, $this->stylist] = [$service, $stylist];
        $this->book($theirs, '09:00')->assertStatus(422);
        $this->getJson("/api/v1/stores/{$mine->slug}/salon")->assertOk()->assertJsonPath('data.has_hours', true)
            ->assertJsonCount(1, 'data.services');
    }
}
