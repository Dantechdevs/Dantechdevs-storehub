import { useCallback, useState, type FormEvent } from "react";

import { useLive } from "@/components/dashboard/Restaurant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeApiError } from "@/lib/api";
import { restaurantService } from "@/lib/api/services/restaurant";
import { salonService, type Appointment } from "@/lib/api/services/salon";

const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
const LABEL: Record<Appointment["status"], string> = {
  booked: "Booked",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};
const SELECT = "h-9 rounded-md border border-input bg-background px-3 text-sm";
const NO_BOOKING = { service: "", stylist: "", name: "", phone: "", time: "", note: "" };

export function Appointments({ canManage, canSell }: { canManage: boolean; canSell: boolean }) {
  const [picked, setPicked] = useState("");
  const setup = useLive(salonService.setup);
  // Until a day is picked, show today as the shop's own time zone sees it.
  const date = picked || (setup.data?.today ?? "");
  const load = useCallback(
    () => (date ? salonService.appointments(date) : Promise.resolve<Appointment[]>([])),
    [date],
  );
  const day = useLive(load);

  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [booking, setBooking] = useState(NO_BOOKING);
  const [service, setService] = useState({ name: "", minutes: "60", price: "" });
  const [stylist, setStylist] = useState("");
  // Phones typed for M-Pesa, by appointment; the booking's own phone is used until changed.
  const [phones, setPhones] = useState<Record<number, string>>({});
  const error = problem || setup.error || day.error;

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      await work();
      return true;
    } catch (e) {
      setProblem(describeApiError(e));
      return false;
    } finally {
      setBusy(false);
      void setup.refresh();
      void day.refresh();
    }
  }

  async function book(e: FormEvent) {
    e.preventDefault();
    const done = await run(() =>
      salonService.book({
        service_id: Number(booking.service),
        stylist_id: Number(booking.stylist),
        customer_name: booking.name.trim(),
        customer_phone: booking.phone.trim() || null,
        date,
        time: booking.time,
        note: booking.note.trim() || null,
      }),
    );
    if (done) {
      setBooking(NO_BOOKING);
      setNotice("Appointment booked.");
    }
  }

  const phoneFor = (a: Appointment) => (phones[a.id] ?? a.customer_phone ?? "").replace(/[\s-]/g, "");
  const validPhone = (p: string) => /^(\+?254|0)[17][0-9]{8}$/.test(p);

  async function payCash(a: Appointment) {
    if (!window.confirm(`Take ${ksh(a.price)} cash from ${a.customer_name}?`)) return;
    if (await run(() => salonService.bill(a.id, "cash"))) setNotice("Cash payment recorded.");
  }

  async function sendPrompt(a: Appointment) {
    await run(async () => {
      const { order_id } = (await salonService.bill(a.id)).data;
      await restaurantService.payMpesa(order_id, phoneFor(a));
      setNotice("M-Pesa prompt sent. Ask the customer to enter their PIN, then tap Check M-Pesa payment.");
    });
  }

  async function checkPayment(paymentId: number) {
    await run(async () => {
      const r = (await restaurantService.verifyPayment(paymentId)).data;
      if (r.status === "success") setNotice("Paid by M-Pesa.");
      else if (r.status === "failed") setProblem(`The M-Pesa payment failed${r.result ? `: ${r.result}` : ""}. You can send the prompt again.`);
      else setNotice("No confirmation from M-Pesa yet. Wait a few seconds and check again.");
    });
  }

  async function addService(e: FormEvent) {
    e.preventDefault();
    const done = await run(() =>
      salonService.addService({
        name: service.name.trim(),
        duration_minutes: Number(service.minutes),
        price: Number(service.price),
      }),
    );
    if (done) setService({ name: "", minutes: "60", price: "" });
  }

  async function addStylist(e: FormEvent) {
    e.preventDefault();
    if (await run(() => salonService.addStylist(stylist.trim()))) setStylist("");
  }

  const services = setup.data?.services ?? [];
  const stylists = setup.data?.stylists ?? [];

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="suspended">{error}</p> : null}
      {notice ? <p role="status" className="card">{notice}</p> : null}

      <div className="row">
        <h2>Appointments</h2>
        <Input type="date" aria-label="Day" className="w-44" value={date} onChange={(e) => setPicked(e.target.value)} />
      </div>

      {canSell && services.length > 0 && stylists.length > 0 ? (
        <form className="card flex flex-wrap items-end gap-3" onSubmit={(e) => void book(e)}>
          <label className="grid gap-1">Service
            <select required className={SELECT} value={booking.service} onChange={(e) => setBooking({ ...booking, service: e.target.value })}>
              <option value="" disabled>Choose</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.duration_minutes} min, {ksh(s.price)})</option>)}
            </select>
          </label>
          <label className="grid gap-1">Stylist
            <select required className={SELECT} value={booking.stylist} onChange={(e) => setBooking({ ...booking, stylist: e.target.value })}>
              <option value="" disabled>Choose</option>
              {stylists.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1">Time<Input required type="time" value={booking.time} onChange={(e) => setBooking({ ...booking, time: e.target.value })} /></label>
          <label className="grid gap-1">Customer<Input required maxLength={100} value={booking.name} onChange={(e) => setBooking({ ...booking, name: e.target.value })} /></label>
          <label className="grid gap-1">Phone (optional)<Input type="tel" maxLength={20} value={booking.phone} onChange={(e) => setBooking({ ...booking, phone: e.target.value })} /></label>
          <label className="grid gap-1">Note (optional)<Input maxLength={200} value={booking.note} onChange={(e) => setBooking({ ...booking, note: e.target.value })} /></label>
          <Button type="submit" disabled={busy || !date}>Book</Button>
        </form>
      ) : null}
      {setup.data && (services.length === 0 || stylists.length === 0) ? (
        <p className="card muted">{canManage ? "Add at least one service and one stylist below to start booking." : "Ask the owner to add services and stylists."}</p>
      ) : null}

      {!day.data && !error ? <p className="muted">Loading…</p> : null}
      {date && day.data && day.data.length === 0 ? <p className="card muted">No appointments on this day.</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {day.data?.map((a) => (
          <article key={a.id} className="card space-y-2">
            <p className="row"><strong>{a.start_time} – {a.end_time}</strong><span className="tag">{LABEL[a.status]}</span></p>
            <p>{a.customer_name}{a.customer_phone ? ` · ${a.customer_phone}` : ""}</p>
            <p className="muted">{a.service} with {a.stylist} · {ksh(a.price)}</p>
            {a.note ? <p className="muted">Note: {a.note}</p> : null}
            {canSell && a.status === "booked" ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={busy} onClick={() => void run(() => salonService.setStatus(a.id, "completed"))}>Completed</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => window.confirm(`Mark ${a.customer_name} as a no-show?`) && void run(() => salonService.setStatus(a.id, "no_show"))}>No-show</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => window.confirm(`Cancel the ${a.start_time} appointment?`) && void run(() => salonService.setStatus(a.id, "cancelled"))}>Cancel</Button>
              </div>
            ) : null}
            {a.payment_status === "paid" ? <p className="active">Paid</p> : null}
            {canSell && a.payment_status !== "paid" && (a.status === "booked" || a.status === "completed") ? (
              <div className="space-y-2 border-t pt-2">
                {a.pending_payment_id ? (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void checkPayment(a.pending_payment_id as number)}>Check M-Pesa payment</Button>
                ) : (
                  <>
                    <Input type="tel" aria-label={`M-Pesa phone for ${a.customer_name}`} placeholder="M-Pesa phone, e.g. 0712345678" value={phones[a.id] ?? a.customer_phone ?? ""} onChange={(e) => setPhones({ ...phones, [a.id]: e.target.value })} />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busy} onClick={() => void payCash(a)}>Take {ksh(a.price)} cash</Button>
                      <Button size="sm" variant="outline" disabled={busy || !validPhone(phoneFor(a))} onClick={() => void sendPrompt(a)}>Send M-Pesa prompt</Button>
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </article>
        ))}
      </div>

      {canManage ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <section className="card space-y-3">
            <h2>Services</h2>
            {services.map((s) => (
              <p key={s.id} className="row">
                <span>{s.name} · {s.duration_minutes} min · {ksh(s.price)}</span>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => window.confirm(`Remove ${s.name}?`) && void run(() => salonService.removeService(s.id))}>Remove</Button>
              </p>
            ))}
            <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => void addService(e)}>
              <label className="grid gap-1">Service name<Input required maxLength={80} value={service.name} onChange={(e) => setService({ ...service, name: e.target.value })} /></label>
              <label className="grid gap-1">Minutes<Input required type="number" min={5} max={600} className="w-24" value={service.minutes} onChange={(e) => setService({ ...service, minutes: e.target.value })} /></label>
              <label className="grid gap-1">Price (KSh)<Input required type="number" min={0} step="0.01" className="w-28" value={service.price} onChange={(e) => setService({ ...service, price: e.target.value })} /></label>
              <Button type="submit" disabled={busy}>Add service</Button>
            </form>
          </section>
          <section className="card space-y-3">
            <h2>Stylists</h2>
            {stylists.map((s) => (
              <p key={s.id} className="row">
                <span>{s.name}</span>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => window.confirm(`Remove ${s.name}?`) && void run(() => salonService.removeStylist(s.id))}>Remove</Button>
              </p>
            ))}
            <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => void addStylist(e)}>
              <label className="grid gap-1">Stylist name<Input required maxLength={60} value={stylist} onChange={(e) => setStylist(e.target.value)} /></label>
              <Button type="submit" disabled={busy}>Add stylist</Button>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}
