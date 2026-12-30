<?php
namespace App\Http\Controllers\Api;

use App\Models\Appointment;
use App\Models\Business;
use App\Models\SalonService;
use App\Models\SalonStylist;
use App\Services\AppointmentService;
use App\Support\Tenant;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Public booking for salons. Only free start times inside the shop's opening hours are offered or accepted,
 * and nothing about other customers is ever returned.
 */
class StorefrontBookingController
{
    private const DAYS_AHEAD = 60;
    private const STEP_MINUTES = 30;
    private const UPCOMING_PER_PHONE = 3;

    public function options(string $slug)
    {
        return $this->inShop($slug, function (Business $b) {
            $today = CarbonImmutable::now($this->timezone($b))->startOfDay();

            return ['data' => [
                'services' => SalonService::where('active', true)->orderBy('name')->get(['id', 'name', 'duration_minutes', 'price']),
                'stylists' => SalonStylist::where('active', true)->orderBy('name')->get(['id', 'name']),
                'today' => $today->format('Y-m-d'),
                'last_day' => $today->addDays(self::DAYS_AHEAD)->format('Y-m-d'),
                // Without opening hours there is nothing to offer, and the page says so.
                'has_hours' => collect($b->settings['hours'] ?? [])->contains(fn ($h) => empty($h['closed']) && ! empty($h['open']) && ! empty($h['close'])),
            ]];
        });
    }

    public function times(Request $request, string $slug)
    {
        return $this->inShop($slug, function (Business $b) use ($request) {
            $data = $request->validate($this->choiceRules());

            return ['data' => $this->freeTimes($b, (int) $data['service_id'], (int) $data['stylist_id'], $data['date'])];
        });
    }

    public function book(Request $request, AppointmentService $appointments, string $slug)
    {
        return $this->inShop($slug, function (Business $b) use ($request, $appointments) {
            $data = $request->validate($this->choiceRules() + [
                'time' => 'required|date_format:H:i',
                'name' => 'required|string|max:100',
                'phone' => ['required', 'regex:/^(\+?254|0)[17][0-9]{8}$/'],
            ]);
            $phone = '0'.substr(preg_replace('/\D/', '', $data['phone']), -9);

            abort_unless(in_array($data['time'], $this->freeTimes($b, (int) $data['service_id'], (int) $data['stylist_id'], $data['date']), true),
                422, 'That time is no longer available. Choose another.');
            abort_if(Appointment::where('customer_phone', $phone)->where('status', 'booked')->where('starts_at', '>', now())->count() >= self::UPCOMING_PER_PHONE,
                422, 'This phone number already has several upcoming bookings. Please call the salon.');

            $start = CarbonImmutable::createFromFormat('!Y-m-d H:i', $data['date'].' '.$data['time'], $this->timezone($b))->utc();
            $a = $appointments->book((int) $data['service_id'], (int) $data['stylist_id'], $start, $data['name'], $phone, 'Booked online');

            return response()->json(['data' => [
                'service' => SalonService::findOrFail($a->service_id)->name,
                'stylist' => SalonStylist::findOrFail($a->stylist_id)->name,
                'date' => $data['date'], 'time' => $data['time'], 'price' => $a->price,
            ]], 201);
        });
    }

    private function choiceRules(): array
    {
        $owned = fn (string $table) => Rule::exists($table, 'id')->where('business_id', Tenant::id())->where('active', true);

        return [
            'service_id' => ['required', 'integer', $owned('salon_services')],
            'stylist_id' => ['required', 'integer', $owned('salon_stylists')],
            'date' => 'required|date_format:Y-m-d',
        ];
    }

    /** @return list<string> Start times as HH:MM in the shop's time zone. */
    private function freeTimes(Business $b, int $serviceId, int $stylistId, string $date): array
    {
        $tz = $this->timezone($b);
        $now = CarbonImmutable::now($tz);
        $day = CarbonImmutable::createFromFormat('!Y-m-d', $date, $tz);
        $hours = $b->settings['hours'][strtolower($day->format('D'))] ?? null;

        if ($day < $now->startOfDay() || $day > $now->startOfDay()->addDays(self::DAYS_AHEAD)
            || ! $hours || ! empty($hours['closed']) || empty($hours['open']) || empty($hours['close'])) {
            return [];
        }

        $open = $day->setTimeFromTimeString($hours['open']);
        $close = $day->setTimeFromTimeString($hours['close']);
        $minutes = SalonService::findOrFail($serviceId)->duration_minutes;
        $taken = Appointment::where('stylist_id', $stylistId)->whereIn('status', ['booked', 'completed'])
            ->where('starts_at', '<', $close->utc())->where('ends_at', '>', $open->utc())->get(['starts_at', 'ends_at']);

        $free = [];
        for ($start = $open; $start->addMinutes($minutes) <= $close; $start = $start->addMinutes(self::STEP_MINUTES)) {
            $end = $start->addMinutes($minutes);
            if ($start > $now && ! $taken->contains(fn ($a) => $a->starts_at < $end && $a->ends_at > $start)) {
                $free[] = $start->format('H:i');
            }
        }

        return $free;
    }

    private function inShop(string $slug, callable $work)
    {
        $business = Business::where('slug', $slug)->where('status', 'active')->firstOrFail();
        abort_unless(($business->settings['shop_type'] ?? null) === 'salon', 404);

        Tenant::set($business->id);
        try {
            return $work($business);
        } finally {
            Tenant::forget();
        }
    }

    private function timezone(Business $b): string
    {
        return $b->timezone ?: 'Africa/Nairobi';
    }
}
