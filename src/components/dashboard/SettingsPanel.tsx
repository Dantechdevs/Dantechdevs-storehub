import { useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { DAYS, StoreHeader } from "@/components/store/StoreProfile";
import { ApiError, describeApiError } from "@/lib/api";
import { settingsService, type BusinessSettings, type Day, type ShopExtras } from "@/lib/api/services/settings";

const input = "mt-1 w-full rounded-lg border px-3 py-2 font-normal";
const zones = ["Africa/Nairobi", "Africa/Kampala", "Africa/Dar_es_Salaam", "Africa/Kigali", "Africa/Lagos", "Africa/Accra", "Africa/Johannesburg"];

function Zone({ title, help, children }: { title: string; help: string; children: ReactNode }) {
  return (
    <section id={`set-${title.split(" ")[0]!.toLowerCase()}`} className="card grid scroll-mt-4 gap-4 lg:grid-cols-[14rem_1fr]">
      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="muted text-sm">{help}</p>
      </div>
      <div className="grid content-start gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

export function SettingsPanel() {
  const [form, setForm] = useState<BusinessSettings | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  // Warn before closing or reloading the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    settingsService.show().then((r) => setForm(r.data)).catch((e) => setError(describeApiError(e)));
  }, []);

  const set = (patch: Partial<BusinessSettings>) => {
    setMessage("");
    setDirty(true);
    setForm((f) => (f ? { ...f, ...patch } : f));
  };

  const extra = (patch: ShopExtras) => {
    setMessage("");
    setDirty(true);
    setForm((f) => (f ? { ...f, settings: { ...f.settings, ...patch } } : f));
  };

  const problem = (key: string) =>
    errors[key] ? <span role="alert" className="suspended block font-normal">{errors[key][0]}</span> : null;

  const link = (key: "whatsapp" | "instagram" | "facebook", label: string, placeholder: string) => (
    <label className="block text-sm font-semibold">
      {label}
      <input className={input} placeholder={placeholder} value={form?.settings[key] ?? ""}
        onChange={(e) => extra({ [key]: e.target.value })} />
      {problem(`settings.${key}`)}
    </label>
  );

  const day = (d: Day) => form?.settings.hours?.[d] ?? { closed: false, open: null, close: null };
  const setDay = (d: Day, patch: Partial<ReturnType<typeof day>>) =>
    extra({ hours: { ...form?.settings.hours, [d]: { ...day(d), ...patch } } });

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024) return setError("That image is larger than 1 MB. Choose a smaller one.");
    setError("");
    setBusy(true);
    try {
      const r = await settingsService.uploadLogo(file);
      // Only the logo changes, so other unsaved edits stay on screen.
      setForm((f) => (f ? { ...f, logo_url: r.data.logo_url } : r.data));
      setMessage("Logo saved.");
    } catch (e) {
      setError(describeApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const removeLogo = async () => {
    setError("");
    try {
      await settingsService.update({ logo_url: null });
      setForm((f) => (f ? { ...f, logo_url: null } : f));
      setMessage("Logo removed.");
    } catch (e) {
      setError(describeApiError(e));
    }
  };

  const field = (key: "name" | "phone" | "email" | "address", label: string, type = "text", max = 255) => (
    <label className="block text-sm font-semibold">
      {label}
      <input className={input} type={type} maxLength={max} required={key === "name"}
        value={form?.[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} />
      {problem(key)}
    </label>
  );

  // Accepts one number, or a "latitude, longitude" pair pasted from Google Maps.
  const coordinate = (key: "latitude" | "longitude", label: string) => (
    <label className="block text-sm font-semibold">
      {label}
      <input className={input} inputMode="decimal" value={form?.[key] ?? ""}
        onChange={(e) => {
          const pair = e.target.value.split(",");
          set(pair.length === 2 && pair[1]!.trim()
            ? { latitude: pair[0]!.trim(), longitude: pair[1]!.trim() }
            : { [key]: e.target.value });
        }} />
    </label>
  );

  const locate = () => {
    if (!navigator.geolocation) return setError("This browser can’t share your location.");
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => set({ latitude: coords.latitude.toFixed(7), longitude: coords.longitude.toFixed(7) }),
      () => setError("Location wasn’t shared. Allow it in the browser, or type the coordinates."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setBusy(true);
    setError("");
    setErrors({});
    try {
      const r = await settingsService.update({
        name: form.name, phone: form.phone || null, email: form.email || null,
        address: form.address || null, description: form.description || null,
        settings: form.settings, timezone: form.timezone,
        latitude: form.latitude || null, longitude: form.longitude || null,
      });
      setForm(r.data);
      setDirty(false);
      setMessage("Changes saved.");
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fieldErrors);
      setError(describeApiError(e));
    } finally {
      setBusy(false);
    }
  };

  if (!form) {
    return error ? <p role="alert" className="suspended">{error}</p> : <p className="muted">Loading…</p>;
  }

  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  const pinned = !!form.latitude && !!form.longitude && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  return (
    <form className="space-y-4" onSubmit={save}>
      <h2 className="text-2xl font-bold">Settings</h2>
      <nav aria-label="Settings sections" className="flex flex-wrap gap-4 text-sm">
        {["Business profile", "Storefront", "Contact", "Opening hours", "Location", "Regional"].map((t) => (
          <a key={t} className="underline" href={`#set-${t.split(" ")[0]!.toLowerCase()}`}>{t}</a>
        ))}
      </nav>

      <Zone title="Business profile" help="What customers see about your shop.">
        {field("name", "Business name", "text", 120)}
        <div className="text-sm font-semibold">
          <label className="block">
            Logo (PNG, JPG or WebP, up to 1 MB)
            <input className={input} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={upload} />
          </label>
          {form.logo_url ? <button type="button" className="underline" onClick={removeLogo}>Remove logo</button> : null}
        </div>
        <label className="block text-sm font-semibold md:col-span-2">
          About your store
          <textarea className={input} rows={3} maxLength={2000} value={form.description ?? ""}
            onChange={(e) => set({ description: e.target.value })} />
          <span className="muted font-normal">{(form.description ?? "").length} of 2000 characters</span>
        </label>
      </Zone>

      <Zone title="Storefront" help="How the top of your public store looks.">
        <label className="block text-sm font-semibold">
          Brand colour
          <input className="mt-1 block h-10 w-24 cursor-pointer" type="color" value={form.settings.brand_colour ?? "#14213d"}
            onChange={(e) => extra({ brand_colour: e.target.value })} />
          {problem("settings.brand_colour")}
        </label>
        <p className="text-sm"><a className="underline" href={`/store/${form.slug}`} target="_blank" rel="noreferrer">Open your store</a></p>
        <div className="overflow-hidden rounded-xl border md:col-span-2" aria-label="Store header preview">
          <StoreHeader info={form} />
        </div>
      </Zone>

      <Zone title="Contact" help="How customers reach you.">
        {field("phone", "Phone", "tel", 30)}
        {field("email", "Business email", "email")}
        {link("whatsapp", "WhatsApp number", "+254712345678")}
        {link("instagram", "Instagram page", "https://instagram.com/yourshop")}
        {link("facebook", "Facebook page", "https://facebook.com/yourshop")}
        <p className="muted text-sm md:col-span-2">These details are shown on your public store.</p>
      </Zone>

      <Zone title="Opening hours" help="Shown on your store once you set a day.">
        <div className="space-y-2 md:col-span-2">
          {DAYS.map(([d, name]) => (
            <div key={d} className="flex flex-wrap items-center gap-3 text-sm">
              <span className="w-24 font-semibold">{name}</span>
              <input type="time" aria-label={`${name} opens`} className="rounded-lg border px-2 py-1" disabled={day(d).closed}
                value={day(d).open ?? ""} onChange={(e) => setDay(d, { open: e.target.value || null })} />
              <span>to</span>
              <input type="time" aria-label={`${name} closes`} className="rounded-lg border px-2 py-1" disabled={day(d).closed}
                value={day(d).close ?? ""} onChange={(e) => setDay(d, { close: e.target.value || null })} />
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={day(d).closed} onChange={(e) => setDay(d, { closed: e.target.checked })} />
                Closed
              </label>
            </div>
          ))}
          {Object.keys(errors).some((k) => k.startsWith("settings.hours"))
            ? <p role="alert" className="suspended">Check the opening hours.</p> : null}
        </div>
      </Zone>

      <Zone title="Location" help="Use your current location while at the shop, or paste coordinates from Google Maps.">
        <div className="md:col-span-2">{field("address", "Address")}</div>
        {coordinate("latitude", "Latitude")}
        {coordinate("longitude", "Longitude")}
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="button" variant="outline" onClick={locate}>Use my current location</Button>
          {pinned ? (
            <a className="text-sm underline" target="_blank" rel="noreferrer"
              href={`https://www.google.com/maps?q=${lat},${lng}`}>Open in Google Maps</a>
          ) : null}
        </div>
        {pinned ? (
          <iframe title="Shop location map" className="h-72 w-full rounded-xl border md:col-span-2"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.008},${lat - 0.005},${lng + 0.008},${lat + 0.005}&layer=mapnik&marker=${lat},${lng}`} />
        ) : (
          <p className="muted rounded-xl border border-dashed p-8 text-center text-sm md:col-span-2">
            Add a latitude and longitude to see your shop on the map.
          </p>
        )}
      </Zone>

      <Zone title="Regional" help="Regional setup for this business.">
        <label className="block text-sm font-semibold">
          Time zone
          <select className={input} value={form.timezone} onChange={(e) => set({ timezone: e.target.value })}>
            {[...new Set([form.timezone, ...zones])].map((z) => <option key={z}>{z}</option>)}
          </select>
          <span className="muted font-normal">Reports use this time zone.</span>
        </label>
        <dl className="text-sm">
          <dt className="muted">Country and currency (fixed)</dt>
          <dd className="font-semibold">{form.country_code}, {form.currency_code}</dd>
          <dt className="muted mt-2">Store link</dt>
          <dd className="font-semibold">/store/{form.slug}</dd>
        </dl>
      </Zone>

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-xl border bg-background p-3">
        <Button type="submit" disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</Button>
        {dirty && !busy ? <p className="muted text-sm">You have unsaved changes.</p> : null}
        {message ? <p role="status" className="text-sm text-emerald-600">{message}</p> : null}
        {error ? <p role="alert" className="suspended">{error}</p> : null}
      </div>
    </form>
  );
}
