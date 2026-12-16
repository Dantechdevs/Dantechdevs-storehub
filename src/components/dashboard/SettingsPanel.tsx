import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type ReactNode } from "react";

import { DAYS, StoreHeader } from "@/components/store/StoreProfile";
import { ApiError, describeApiError } from "@/lib/api";
import { settingsService, type BusinessSettings, type Day, type ShopExtras } from "@/lib/api/services/settings";

const input = "mt-1 w-full rounded-lg border bg-background px-3 py-2 font-normal outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 disabled:opacity-50";
const zones = ["Africa/Nairobi", "Africa/Kampala", "Africa/Dar_es_Salaam", "Africa/Kigali", "Africa/Lagos", "Africa/Accra", "Africa/Johannesburg"];
const swatches = ["#14213d", "#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#c2410c", "#15803d", "#111827"];

const SECTIONS = [
  { id: "set-business", label: "Business profile", icon: "store" },
  { id: "set-storefront", label: "Storefront", icon: "brush" },
  { id: "set-contact", label: "Contact", icon: "phone" },
  { id: "set-opening", label: "Opening hours", icon: "clock" },
  { id: "set-location", label: "Location", icon: "pin" },
  { id: "set-regional", label: "Regional", icon: "globe" },
] as const;

const ICONS: Record<string, string> = {
  store: "M3 9l1-5h16l1 5M3 9v11h18V9M3 9h18M9 20v-6h6v6",
  brush: "M9 11l8-8 4 4-8 8M9 11a4 4 0 0 0-4 4c0 2-1 3-2 4 3 1 7 1 8-1a4 4 0 0 0-2-7z",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6",
  chat: "M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z",
  insta: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  fb: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z",
  clock: "M12 6v6l4 2M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z",
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20",
  upload: "M12 16V4m0 0-4 4m4-4 4 4M4 20h16",
  check: "M20 6 9 17l-5-5",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14",
};

function Icon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function Zone({ id, title, help, children }: { id: string; title: string; help: string; children: ReactNode }) {
  return (
    <section id={id} className="card grid scroll-mt-4 gap-5 lg:grid-cols-[13rem_1fr]">
      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="muted text-sm">{help}</p>
      </div>
      <div className="grid content-start gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus:outline-none focus:ring-2 focus:ring-violet-500/40 ${on ? "bg-violet-600" : "bg-slate-300"}`}>
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${on ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

const btn = "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]";
const btnPrimary = `${btn} bg-violet-600 text-white shadow-sm hover:bg-violet-700`;
const btnOutline = `${btn} border border-slate-300 bg-background text-slate-800 hover:bg-slate-50`;
const btnGhost = `${btn} text-slate-600 hover:bg-slate-100`;
const sm = "!px-3 !py-1.5 !text-xs";

const HEX = /^#[0-9a-fA-F]{6}$/;

export function SettingsPanel() {
  const [form, setForm] = useState<BusinessSettings | null>(null);
  const [original, setOriginal] = useState<BusinessSettings | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  // Warn before closing or reloading the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    settingsService.show().then((r) => { setForm(r.data); setOriginal(r.data); }).catch((e) => setError(describeApiError(e)));
  }, []);

  // Highlight the section being read.
  useEffect(() => {
    if (!form) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-10% 0px -70% 0px" },
    );
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [form === null]);

  // "Saved" confirmation fades after a few seconds.
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 3500);
    return () => clearTimeout(t);
  }, [message]);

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
    errors[key] ? <span role="alert" className="suspended block text-sm font-normal">{errors[key][0]}</span> : null;

  const hint = (text: string) => <span className="mt-1 block text-xs font-normal text-amber-600">{text}</span>;

  const withIcon = (icon: string, el: ReactNode) => (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400"><Icon name={icon} /></span>
      {el}
    </div>
  );

  const link = (key: "whatsapp" | "instagram" | "facebook", label: string, placeholder: string, icon: string) => {
    const v = form?.settings[key] ?? "";
    const bad = v && (key === "whatsapp" ? !/^\+\d{9,15}$/.test(v) : !/^https:\/\/\S+\.\S+/.test(v));
    return (
      <label className="block text-sm font-semibold">
        {label}
        {withIcon(icon, <input className={`${input} pl-10`} placeholder={placeholder} value={v}
          onChange={(e) => extra({ [key]: e.target.value })} />)}
        {bad ? hint(key === "whatsapp" ? "Use international format, e.g. +254712345678." : "Use a full link starting with https://") : null}
        {problem(`settings.${key}`)}
      </label>
    );
  };

  const day = (d: Day) => form?.settings.hours?.[d] ?? { closed: false, open: null, close: null };
  const setDay = (d: Day, patch: Partial<ReturnType<typeof day>>) =>
    extra({ hours: { ...form?.settings.hours, [d]: { ...day(d), ...patch } } });

  const copyMondayToAll = () => {
    const mon = day("mon");
    const hours: NonNullable<ShopExtras["hours"]> = {};
    DAYS.forEach(([d]) => { hours[d] = { ...mon }; });
    extra({ hours });
  };

  const sendLogo = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Logo must be a PNG, JPG or WebP image.");
    if (file.size > 1024 * 1024) return setError("That image is larger than 1 MB. Choose a smaller one.");
    setError("");
    setBusy(true);
    try {
      const r = await settingsService.uploadLogo(file);
      // Only the logo changes, so other unsaved edits stay on screen.
      setForm((f) => (f ? { ...f, logo_url: r.data.logo_url } : r.data));
      setOriginal((o) => (o ? { ...o, logo_url: r.data.logo_url } : r.data));
      setMessage("Logo saved.");
    } catch (e) {
      setError(describeApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    void sendLogo(file);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!busy) void sendLogo(event.dataTransfer.files?.[0]);
  };

  const removeLogo = async () => {
    setError("");
    try {
      await settingsService.update({ logo_url: null });
      setForm((f) => (f ? { ...f, logo_url: null } : f));
      setOriginal((o) => (o ? { ...o, logo_url: null } : o));
      setMessage("Logo removed.");
    } catch (e) {
      setError(describeApiError(e));
    }
  };

  const field = (key: "name" | "phone" | "email" | "address", label: string, type = "text", max = 255, icon?: string) => {
    const el = (
      <input className={`${input} ${icon ? "pl-10" : ""}`} type={type} maxLength={max} required={key === "name"}
        value={form?.[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} />
    );
    return (
      <label className="block text-sm font-semibold">
        {label}
        {icon ? withIcon(icon, el) : el}
        {problem(key)}
      </label>
    );
  };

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
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { set({ latitude: coords.latitude.toFixed(7), longitude: coords.longitude.toFixed(7) }); setLocating(false); },
      () => { setError("Location wasn’t shared. Allow it in the browser, or type the coordinates."); setLocating(false); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const discard = () => {
    if (!original) return;
    setForm(original);
    setDirty(false);
    setErrors({});
    setError("");
    setMessage("");
  };

  const copyLink = async () => {
    if (!form) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/store/${form.slug}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn’t copy. Select the link and copy it manually.");
    }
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
      setOriginal(r.data);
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
  const colour = form.settings.brand_colour ?? "#14213d";
  const showBar = dirty || busy || !!message || !!error;

  return (
    <form className="space-y-4 pb-24" onSubmit={save}>
      <h2 className="text-2xl font-bold">Settings</h2>

      <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
        <nav aria-label="Settings sections"
          className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:flex-col lg:self-start lg:overflow-visible">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}
              onClick={() => setActive(s.id)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                active === s.id ? "bg-violet-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}>
              <Icon name={s.icon} />
              {s.label}
            </a>
          ))}
        </nav>

        <div className="min-w-0 space-y-4">
          <Zone id="set-business" title="Business profile" help="What customers see about your shop.">
            {field("name", "Business name", "text", 120, "store")}
            <div className="text-sm font-semibold">
              Logo
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={drop}
                className={`mt-1 flex items-center gap-3 rounded-lg border-2 border-dashed p-3 transition ${
                  dragging ? "border-violet-500 bg-violet-50" : "border-slate-300"}`}>
                {form.logo_url ? (
                  <img src={form.logo_url} alt="Current logo" className="h-14 w-14 shrink-0 rounded-lg border bg-white object-contain" />
                ) : (
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    <Icon name="upload" className="h-6 w-6" />
                  </span>
                )}
                <div className="min-w-0 text-xs font-normal text-slate-500">
                  <p>Drag an image here, or</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <button type="button" className={`${btnOutline} ${sm}`} disabled={busy} onClick={() => fileRef.current?.click()}>
                      {busy ? "Uploading…" : form.logo_url ? "Replace" : "Choose file"}
                    </button>
                    {form.logo_url ? (
                      <button type="button" className={`${btnGhost} ${sm}`} disabled={busy} onClick={removeLogo}>
                        <Icon name="trash" className="mr-1 h-3.5 w-3.5" />Remove
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-1">PNG, JPG or WebP, up to 1 MB.</p>
                </div>
                <input ref={fileRef} className="hidden" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={upload} />
              </div>
            </div>
            <label className="block text-sm font-semibold md:col-span-2">
              About your store
              <textarea className={input} rows={4} maxLength={2000} value={form.description ?? ""}
                onChange={(e) => set({ description: e.target.value })} />
              <span className="muted text-xs font-normal">{(form.description ?? "").length} of 2000 characters</span>
            </label>
          </Zone>

          <Zone id="set-storefront" title="Storefront" help="How the top of your public store looks.">
            <div className="text-sm font-semibold md:col-span-2">
              Brand colour
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {swatches.map((c) => (
                  <button key={c} type="button" aria-label={`Use ${c}`} onClick={() => extra({ brand_colour: c })}
                    style={{ backgroundColor: c }}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-white ring-offset-2 transition hover:scale-110 ${
                      colour.toLowerCase() === c ? "ring-2 ring-violet-500" : ""}`}>
                    {colour.toLowerCase() === c ? <Icon name="check" className="h-4 w-4" /> : null}
                  </button>
                ))}
                <label className="ml-2 flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1 text-xs font-normal">
                  <input type="color" className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0" value={HEX.test(colour) ? colour : "#14213d"}
                    onChange={(e) => extra({ brand_colour: e.target.value })} aria-label="Pick a custom colour" />
                  Custom
                </label>
                <input className="w-28 rounded-lg border bg-background px-2 py-1 font-mono text-xs font-normal" value={colour} maxLength={7}
                  aria-label="Hex colour" onChange={(e) => extra({ brand_colour: e.target.value })} />
              </div>
              {colour && !HEX.test(colour) ? hint("Use a 6-digit hex colour like #14213d.") : null}
              {problem("settings.brand_colour")}
            </div>
            <div className="md:col-span-2">
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="muted">Live preview</span>
                <a className="font-medium text-violet-700 hover:underline" href={`/store/${form.slug}`} target="_blank" rel="noreferrer">Open your store ↗</a>
              </div>
              <div className="overflow-hidden rounded-xl border" aria-label="Store header preview">
                <StoreHeader info={form} />
              </div>
            </div>
          </Zone>

          <Zone id="set-contact" title="Contact" help="How customers reach you.">
            {field("phone", "Phone", "tel", 30, "phone")}
            {field("email", "Business email", "email", 255, "mail")}
            {link("whatsapp", "WhatsApp number", "+254712345678", "chat")}
            {link("instagram", "Instagram page", "https://instagram.com/yourshop", "insta")}
            {link("facebook", "Facebook page", "https://facebook.com/yourshop", "fb")}
            <p className="muted text-sm md:col-span-2">These details are shown on your public store.</p>
          </Zone>

          <Zone id="set-opening" title="Opening hours" help="Shown on your store once you set a day.">
            <div className="space-y-2 md:col-span-2">
              <div className="flex justify-end">
                <button type="button" className={`${btnOutline} ${sm}`} onClick={copyMondayToAll}>
                  <Icon name="copy" className="mr-1 h-3.5 w-3.5" />Copy Monday to all days
                </button>
              </div>
              {DAYS.map(([d, name]) => {
                const open = !day(d).closed;
                return (
                  <div key={d} className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                    <Switch on={open} label={`${name} open`} onChange={(v) => setDay(d, { closed: !v })} />
                    <span className="w-24 font-semibold">{name}</span>
                    {open ? (
                      <>
                        <input type="time" aria-label={`${name} opens`} className="rounded-lg border bg-background px-2 py-1"
                          value={day(d).open ?? ""} onChange={(e) => setDay(d, { open: e.target.value || null })} />
                        <span className="muted">to</span>
                        <input type="time" aria-label={`${name} closes`} className="rounded-lg border bg-background px-2 py-1"
                          value={day(d).close ?? ""} onChange={(e) => setDay(d, { close: e.target.value || null })} />
                      </>
                    ) : <span className="muted">Closed</span>}
                  </div>
                );
              })}
              {Object.keys(errors).some((k) => k.startsWith("settings.hours"))
                ? <p role="alert" className="suspended">Check the opening hours.</p> : null}
            </div>
          </Zone>

          <Zone id="set-location" title="Location" help="Use your current location while at the shop, or paste coordinates from Google Maps.">
            <div className="md:col-span-2">{field("address", "Address", "text", 255, "pin")}</div>
            {coordinate("latitude", "Latitude")}
            {coordinate("longitude", "Longitude")}
            <div className="flex flex-wrap items-center gap-3 md:col-span-2">
              <button type="button" className={btnPrimary} disabled={locating} onClick={locate}>
                <Icon name="pin" className="mr-1.5 h-4 w-4" />{locating ? "Finding you…" : "Use my current location"}
              </button>
              {pinned ? (
                <a className="text-sm font-medium text-violet-700 hover:underline" target="_blank" rel="noreferrer"
                  href={`https://www.google.com/maps?q=${lat},${lng}`}>Open in Google Maps ↗</a>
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

          <Zone id="set-regional" title="Regional" help="Regional setup for this business.">
            <label className="block text-sm font-semibold">
              Time zone
              <select className={input} value={form.timezone} onChange={(e) => set({ timezone: e.target.value })}>
                {[...new Set([form.timezone, ...zones])].map((z) => <option key={z}>{z}</option>)}
              </select>
              <span className="muted text-xs font-normal">Reports use this time zone.</span>
            </label>
            <div className="space-y-4 text-sm">
              <div>
                <p className="muted">Country and currency</p>
                <p className="mt-1 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 font-semibold">
                  {form.country_code} · {form.currency_code}
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">Fixed</span>
                </p>
              </div>
              <div>
                <p className="muted">Store link</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate rounded-lg border bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-700">
                    /store/{form.slug}
                  </span>
                  <button type="button" onClick={copyLink}
                    className={`${btn} border ${copied ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-300 bg-background text-slate-800 hover:bg-slate-50"}`}>
                    <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />{copied ? "Copied" : "Copy link"}
                  </button>
                </div>
              </div>
            </div>
          </Zone>
        </div>
      </div>

      {showBar ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur lg:left-64">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 text-sm">
              {error ? <p role="alert" className="suspended">{error}</p>
                : message ? <p role="status" className="flex items-center gap-1.5 font-medium text-emerald-600"><Icon name="check" />{message}</p>
                : dirty ? <p className="muted">You have unsaved changes.</p> : null}
            </div>
            {dirty ? <button type="button" className={btnGhost} disabled={busy} onClick={discard}>Discard</button> : null}
            <button type="submit" className={btnPrimary} disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
