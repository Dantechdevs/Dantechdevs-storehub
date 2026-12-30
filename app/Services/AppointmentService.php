<?php
namespace App\Services;

use App\Models\Appointment;
use App\Models\SalonService;
use App\Models\SalonStylist;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/** The one place an appointment is made, so staff and online bookings cannot overlap each other. */
class AppointmentService
{
    /** @param CarbonImmutable $start in UTC. Call with the tenant already set. */
    public function book(int $serviceId, int $stylistId, CarbonImmutable $start, string $name, ?string $phone, ?string $note): Appointment
    {
        return DB::transaction(function () use ($serviceId, $stylistId, $start, $name, $phone, $note) {
            // Locking the stylist makes two bookings for them run one after the other, so both cannot pass the check.
            $stylist = SalonStylist::lockForUpdate()->findOrFail($stylistId);
            $service = SalonService::findOrFail($serviceId);
            $end = $start->addMinutes($service->duration_minutes);

            $clash = Appointment::where('stylist_id', $stylist->id)->whereIn('status', ['booked', 'completed'])
                ->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists();
            abort_if($clash, 422, "{$stylist->name} already has an appointment at that time.");

            return Appointment::create([
                'service_id' => $service->id, 'stylist_id' => $stylist->id,
                'customer_name' => $name, 'customer_phone' => $phone,
                'starts_at' => $start, 'ends_at' => $end, 'price' => $service->price,
                'status' => 'booked', 'note' => $note,
            ]);
        });
    }
}
