<?php
namespace App\Http\Controllers\Api;

use App\Models\Appointment;
use App\Models\Business;
use App\Models\Location;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\SalonService;
use App\Models\SalonStylist;
use App\Support\Audit;
use App\Support\Permissions;
use App\Support\Tenant;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Salon services, stylists and appointments. Times are entered and shown in the business's time zone and
 * stored in UTC. A stylist cannot have two live (booked or completed) appointments that overlap.
 */
class SalonController
{
    public function setup(Request $request)
    {
        Permissions::authorize($request, 'orders.view');

        return ['data' => [
            'services' => SalonService::where('active', true)->orderBy('name')->get(),
            'stylists' => SalonStylist::where('active', true)->orderBy('name')->get(),
            'today' => CarbonImmutable::now($this->timezone())->format('Y-m-d'),
        ]];
    }

    public function storeService(Request $request)
    {
        Permissions::authorize($request, 'settings.manage');

        return response()->json(['data' => SalonService::create($this->serviceRules($request))], 201);
    }

    public function updateService(Request $request, string $id)
    {
        Permissions::authorize($request, 'settings.manage');
        $service = SalonService::where('active', true)->findOrFail($id);
        $service->update($this->serviceRules($request));

        return ['data' => $service];
    }

    public function destroyService(Request $request, string $id)
    {
        return $this->remove($request, SalonService::findOrFail($id), 'service_id');
    }

    public function storeStylist(Request $request)
    {
        Permissions::authorize($request, 'settings.manage');
        $data = $request->validate(['name' => ['required', 'string', 'max:60',
            Rule::unique('salon_stylists')->where('business_id', Tenant::id())->where('active', true)]]);

        return response()->json(['data' => SalonStylist::create($data)], 201);
    }

    public function destroyStylist(Request $request, string $id)
    {
        return $this->remove($request, SalonStylist::findOrFail($id), 'stylist_id');
    }

    public function appointments(Request $request)
    {
        Permissions::authorize($request, 'orders.view');
        $tz = $this->timezone();
        $date = $request->validate(['date' => 'nullable|date_format:Y-m-d'])['date']
            ?? CarbonImmutable::now($tz)->format('Y-m-d');
        $start = CarbonImmutable::createFromFormat('!Y-m-d', $date, $tz);

        $rows = Appointment::where('starts_at', '>=', $start->utc())->where('starts_at', '<', $start->addDay()->utc())
            ->orderBy('starts_at')->orderBy('id')->get();
        // Removed services and stylists still name their past appointments.
        $services = SalonService::pluck('name', 'id');
        $stylists = SalonStylist::pluck('name', 'id');
        $orders = Order::with('payments')->whereIn('id', $rows->pluck('order_id')->filter())->get()->keyBy('id');

        return ['data' => $rows->map(fn (Appointment $a) => $this->present($a, $services[$a->service_id], $stylists[$a->stylist_id], $tz, $orders->get($a->order_id)))->values()];
    }

    public function book(Request $request)
    {
        Permissions::authorize($request, 'sales.manage');
        $owned = fn (string $table) => Rule::exists($table, 'id')->where('business_id', Tenant::id())->where('active', true);
        $data = $request->validate([
            'service_id' => ['required', 'integer', $owned('salon_services')],
            'stylist_id' => ['required', 'integer', $owned('salon_stylists')],
            'customer_name' => 'required|string|max:100',
            'customer_phone' => 'nullable|string|max:20',
            'date' => 'required|date_format:Y-m-d',
            'time' => 'required|date_format:H:i',
            'note' => 'nullable|string|max:200',
        ]);
        $tz = $this->timezone();
        $start = CarbonImmutable::createFromFormat('!Y-m-d H:i', $data['date'].' '.$data['time'], $tz)->utc();

        $appointment = DB::transaction(function () use ($data, $start) {
            // Locking the stylist makes two bookings for them run one after the other, so both cannot pass the check.
            $stylist = SalonStylist::lockForUpdate()->findOrFail($data['stylist_id']);
            $service = SalonService::findOrFail($data['service_id']);
            $end = $start->addMinutes($service->duration_minutes);

            $clash = Appointment::where('stylist_id', $stylist->id)->whereIn('status', ['booked', 'completed'])
                ->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists();
            abort_if($clash, 422, "{$stylist->name} already has an appointment at that time.");

            return Appointment::create([
                'service_id' => $service->id, 'stylist_id' => $stylist->id,
                'customer_name' => $data['customer_name'], 'customer_phone' => $data['customer_phone'] ?? null,
                'starts_at' => $start, 'ends_at' => $end, 'price' => $service->price,
                'status' => 'booked', 'note' => $data['note'] ?? null,
            ]);
        });

        return response()->json(['data' => $this->present($appointment,
            SalonService::findOrFail($appointment->service_id)->name,
            SalonStylist::findOrFail($appointment->stylist_id)->name, $tz)], 201);
    }

    public function setStatus(Request $request, string $id)
    {
        Permissions::authorize($request, 'sales.manage');
        $to = $request->validate(['status' => ['required', Rule::in(['completed', 'cancelled', 'no_show'])]])['status'];
        $appointment = Appointment::findOrFail($id);

        // Only a booked appointment can change, and only once.
        $moved = Appointment::whereKey($appointment->id)->where('status', 'booked')->update(['status' => $to]);
        abort_if($moved === 0, 422, 'This appointment is already closed.');

        return ['data' => ['id' => $appointment->id, 'status' => $to]];
    }

    /**
     * Turns the appointment into an order, so cash, M-Pesa and reports treat it like any other sale. With
     * method=cash it is also paid and closed. Without it, the order waits for an M-Pesa prompt.
     * Asking twice returns the same order.
     */
    public function bill(Request $request, string $id)
    {
        Permissions::authorize($request, 'sales.manage');
        $cash = $request->validate(['method' => ['nullable', Rule::in(['cash'])]])['method'] ?? null;

        $order = DB::transaction(function () use ($request, $id, $cash) {
            $appointment = Appointment::lockForUpdate()->findOrFail($id);
            abort_if(in_array($appointment->status, ['cancelled', 'no_show'], true), 422, 'This appointment cannot be charged.');

            $order = $appointment->order_id ? Order::lockForUpdate()->find($appointment->order_id) : null;
            // An order cancelled from the Orders page can be replaced.
            if (! $order || $order->status === 'cancelled') {
                $order = $this->createOrder($appointment, $request->user()->id);
                $appointment->update(['order_id' => $order->id, 'status' => 'completed']);
            }

            if ($cash) {
                $paid = Order::whereKey($order->id)->where('payment_status', 'unpaid')
                    ->whereDoesntHave('payments', fn ($p) => $p->where('status', 'pending'))
                    ->update(['payment_status' => 'paid', 'status' => 'completed']);
                abort_if($paid === 0, 422, 'This is already paid, or an M-Pesa payment is still waiting.');
                OrderStatusHistory::create(['order_id' => $order->id, 'status' => 'completed', 'user_id' => $request->user()->id]);
                Audit::log('order.pay_cash', 'order', $order->id, []);
            }

            return $order->refresh();
        });

        return ['data' => ['order_id' => $order->id, 'payment_status' => $order->payment_status]];
    }

    private function createOrder(Appointment $a, int $userId): Order
    {
        $location = Location::orderBy('id')->first() ?? Location::create(['name' => 'Main shop']);
        $service = SalonService::findOrFail($a->service_id);

        $order = Order::create([
            'location_id' => $location->id, 'order_number' => 'ORD-'.Str::upper(Str::random(10)),
            'idempotency_key' => 'appointment-'.$a->id.'-'.Str::random(8),
            'currency_code' => Business::findOrFail(Tenant::id())->currency_code,
            'subtotal' => $a->price, 'discount_total' => 0, 'total' => $a->price,
        ]);
        // A service uses no stock and has no cost price, so its whole price counts as profit.
        $order->items()->create([
            'product_id' => null, 'name' => $service->name, 'unit_price' => $a->price,
            'cost_price' => 0, 'quantity' => 1, 'line_total' => $a->price,
        ]);
        OrderStatusHistory::create(['order_id' => $order->id, 'status' => 'pending', 'user_id' => $userId]);

        return $order;
    }

    /** Deletes it, or only hides it when appointments still point at it. */
    private function remove(Request $request, SalonService|SalonStylist $item, string $column)
    {
        Permissions::authorize($request, 'settings.manage');
        abort_if(Appointment::where($column, $item->id)->where('status', 'booked')->where('ends_at', '>', now())->exists(), 422,
            'There are upcoming appointments. Cancel them first.');

        Appointment::where($column, $item->id)->exists() ? $item->update(['active' => false]) : $item->delete();

        return response()->noContent();
    }

    private function serviceRules(Request $request): array
    {
        return $request->validate([
            'name' => 'required|string|max:80',
            'duration_minutes' => 'required|integer|min:5|max:600',
            'price' => 'required|numeric|min:0|max:1000000',
        ]);
    }

    private function present(Appointment $a, string $service, string $stylist, string $tz, ?Order $order = null): array
    {
        $order = $order?->status === 'cancelled' ? null : $order;

        return [
            'order_id' => $order?->id, 'payment_status' => $order?->payment_status,
            'pending_payment_id' => $order?->payments->where('status', 'pending')->last()?->id,
            'id' => $a->id, 'service' => $service, 'stylist' => $stylist,
            'customer_name' => $a->customer_name, 'customer_phone' => $a->customer_phone,
            'start_time' => $a->starts_at->copy()->setTimezone($tz)->format('H:i'),
            'end_time' => $a->ends_at->copy()->setTimezone($tz)->format('H:i'),
            'price' => $a->price, 'status' => $a->status, 'note' => $a->note,
        ];
    }

    private function timezone(): string
    {
        return Business::findOrFail(Tenant::id())->timezone ?: 'Africa/Nairobi';
    }
}
