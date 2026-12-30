import { useEffect, useState, type FormEvent } from "react";

import { describeApiError } from "@/lib/api";
import { bookingService, type Booked, type BookingOptions } from "@/lib/api/services/booking";

const FIELD = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm";

/** Lets a shopper book a salon appointment. Only free times from the server are offered. */
export function BookingSection({ slug }: { slug: string }) {
  const [options, setOptions] = useState<BookingOptions | null>(null);
  const [service, setService] = useState("");
  const [stylist, setStylist] = useState("");
  const [date, setDate] = useState("");
  const [times, setTimes] = useState<string[] | null>(null);
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState<Booked | null>(null);
  // Bumped to ask for the free times again, for example after someone else took one.
  const [round, setRound] = useState(0);

  useEffect(() => {
    bookingService.options(slug).then((o) => {
      setOptions(o);
      setDate(o.today);
    }, (e) => setError(describeApiError(e)));
  }, [slug]);

  useEffect(() => {
    setTimes(null);
    setTime("");
    if (!service || !stylist || !date) return;
    // Ignore the answer if the choice changed while it was on its way.
    let current = true;
    bookingService
      .times(slug, { service_id: Number(service), stylist_id: Number(stylist), date })
      .then((t) => current && setTimes(t), (e) => current && setError(describeApiError(e)));
    return () => {
      current = false;
    };
  }, [slug, service, stylist, date, round]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setBooked(
        await bookingService.book(slug, {
          service_id: Number(service),
          stylist_id: Number(stylist),
          date,
          time,
          name: name.trim(),
          phone: phone.replace(/[\s-]/g, ""),
        }),
      );
    } catch (err) {
      setError(describeApiError(err));
      setRound((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }

  if (options && (options.services.length === 0 || options.stylists.length === 0)) return null;

  return (
    <div className="rounded-2xl bg-white p-6 ring-1 ring-slate-100">
      <h2 className="text-lg font-bold">Book an appointment</h2>
      {error ? <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {!options && !error ? <p className="mt-2 text-sm text-slate-500">Loading…</p> : null}
      {options && !options.has_hours ? <p className="mt-2 text-sm text-slate-600">Online booking is not open yet. Please call us.</p> : null}

      {booked ? (
        <div role="status" className="mt-3 space-y-2 text-sm">
          <p className="font-semibold">You are booked.</p>
          <p>{booked.service} with {booked.stylist} on {booked.date} at {booked.time}. Price: KSh {Number(booked.price).toLocaleString("en-KE")}, paid at the salon.</p>
          <button type="button" className="font-semibold text-[var(--brand)] underline" onClick={() => { setBooked(null); setRound((r) => r + 1); }}>Book another</button>
        </div>
      ) : options?.has_hours ? (
        <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(e) => void submit(e)}>
          <label className="grid gap-1 text-sm">Service
            <select required className={FIELD} value={service} onChange={(e) => setService(e.target.value)}>
              <option value="" disabled>Choose</option>
              {options.services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.duration_minutes} min, KSh {Number(s.price).toLocaleString("en-KE")})</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Stylist
            <select required className={FIELD} value={stylist} onChange={(e) => setStylist(e.target.value)}>
              <option value="" disabled>Choose</option>
              {options.stylists.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Day
            <input required type="date" className={FIELD} min={options.today} max={options.last_day} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>

          <div className="sm:col-span-3">
            {!service || !stylist ? <p className="text-sm text-slate-500">Choose a service and a stylist to see free times.</p> : null}
            {times && times.length === 0 ? <p className="text-sm text-slate-500">No free times that day. Try another day or stylist.</p> : null}
            <div className="flex flex-wrap gap-2">
              {times?.map((t) => (
                <button key={t} type="button" aria-pressed={time === t} onClick={() => setTime(t)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${time === t ? "bg-[var(--brand)] text-[var(--brand-ink)]" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{t}</button>
              ))}
            </div>
          </div>

          <label className="grid gap-1 text-sm">Your name
            <input required maxLength={100} autoComplete="name" className={FIELD} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">Phone
            <input required type="tel" autoComplete="tel" placeholder="0712345678" className={FIELD} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <button type="submit" disabled={busy || !time} className="h-10 self-end rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--brand-ink)] disabled:opacity-40">
            {busy ? "Booking…" : "Book"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
