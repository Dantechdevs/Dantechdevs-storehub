import { useEffect, useState, type ReactNode } from "react";

import type { StoreInfo } from "@/lib/api";
import type { Day, ShopExtras } from "@/lib/api/services/settings";

export const DAYS: [Day, string][] = [
  ["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"],
  ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"],
];

/** Black or white, whichever reads better on the chosen colour. */
function textOn(hex: string) {
  const rgb = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return rgb(1) * 0.299 + rgb(3) * 0.587 + rgb(5) * 0.114 > 150 ? "#111" : "#fff";
}

const KEYS: Day[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const minutes = (t?: string | null) => {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? (h as number) * 60 + (m as number) : null;
};
const clock = (t: string) => {
  const [h, m] = t.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

/** Open or closed right now, from the opening hours the owner set. Uses the visitor's clock. */
export function openStatus(hours: ShopExtras["hours"] | undefined, now: Date): { open: boolean; text: string } | null {
  if (!hours || Object.keys(hours).length === 0) return null;
  const today = now.getDay();
  const cur = now.getHours() * 60 + now.getMinutes();
  const h = hours[KEYS[today]!];
  const o = minutes(h?.open);
  const c = minutes(h?.close);
  if (h && !h.closed && o !== null && c !== null) {
    const isOpen = c <= o ? cur >= o || cur < c : cur >= o && cur < c;
    if (isOpen) return { open: true, text: `Open now · closes ${clock(h.close!)}` };
    if (cur < o) return { open: false, text: `Closed · opens today ${clock(h.open!)}` };
  }
  for (let i = 1; i <= 7; i++) {
    const d = (today + i) % 7;
    const next = hours[KEYS[d]!];
    if (next && !next.closed && next.open) {
      return { open: false, text: `Closed · opens ${i === 1 ? "tomorrow" : SHORT[d]} ${clock(next.open)}` };
    }
  }
  return { open: false, text: "Closed" };
}

export function OpenBadge({ hours }: { hours: ShopExtras["hours"] | undefined }) {
  // Read the clock after mounting so the server and browser never disagree.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const s = now ? openStatus(hours, now) : null;
  if (!s) return null;
  return (
    <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-0.5 text-xs font-medium">
      <span className={`h-2 w-2 rounded-full ${s.open ? "bg-emerald-400" : "bg-red-400"}`} />
      {s.text}
    </span>
  );
}

export function StoreHeader({ info, children }: { info: Partial<StoreInfo> | null; children?: ReactNode }) {
  const colour = info?.settings?.brand_colour;
  const valid = colour && /^#[0-9a-f]{6}$/i.test(colour) ? colour : null;

  return (
    <header style={{ background: valid ?? "var(--sa-navy, #14213d)", color: valid ? textOn(valid) : "#fff", padding: "16px 24px" }}
      className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {info?.logo_url ? <img src={info.logo_url} alt="" className="h-12 w-12 rounded-lg bg-white object-contain" /> : null}
        <div className="min-w-0">
          <strong className="block text-xl">{info?.name || "Online store"}</strong>
          {info?.description ? <span className="block max-w-prose text-sm">{info.description}</span> : null}
          <OpenBadge hours={info?.settings?.hours} />
        </div>
      </div>
      {children}
    </header>
  );
}

export function StoreVisit({ info }: { info: StoreInfo | null }) {
  if (!info) return null;
  const s = info.settings ?? {};
  const links = [
    s.whatsapp ? ["WhatsApp", `https://wa.me/${s.whatsapp.replace(/\D/g, "").replace(/^0/, "254")}`] : null,
    info.phone ? [`Call ${info.phone}`, `tel:${info.phone}`] : null,
    info.email ? ["Email", `mailto:${info.email}`] : null,
    s.instagram ? ["Instagram", s.instagram] : null,
    s.facebook ? ["Facebook", s.facebook] : null,
    info.latitude && info.longitude ? ["Directions", `https://www.google.com/maps?q=${info.latitude},${info.longitude}`] : null,
  ].filter((l): l is string[] => l !== null);
  const hours = DAYS.filter(([d]) => s.hours?.[d]);
  if (!links.length && !hours.length && !info.address) return null;

  return (
    <section className="card" style={{ marginTop: 24 }}>
      <h2 className="font-bold">Visit or contact us</h2>
      {info.address ? <p>{info.address}</p> : null}
      <p className="flex flex-wrap gap-4">
        {links.map(([label, href]) => <a key={label} className="underline" href={href} target="_blank" rel="noreferrer">{label}</a>)}
      </p>
      {hours.length ? (
        <dl className="grid max-w-xs grid-cols-2 gap-x-4 text-sm">
          {hours.map(([d, name]) => {
            const h = s.hours?.[d];
            return [
              <dt key={d}>{name}</dt>,
              <dd key={`${d}-v`}>{h?.closed ? "Closed" : `${h?.open ?? ""} to ${h?.close ?? ""}`}</dd>,
            ];
          })}
        </dl>
      ) : null}
    </section>
  );
}
