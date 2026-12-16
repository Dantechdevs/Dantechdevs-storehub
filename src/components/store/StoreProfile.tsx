import type { ReactNode } from "react";

import type { StoreInfo } from "@/lib/api";
import type { Day } from "@/lib/api/services/settings";

export const DAYS: [Day, string][] = [
  ["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"],
  ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"],
];

/** Black or white, whichever reads better on the chosen colour. */
function textOn(hex: string) {
  const rgb = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return rgb(1) * 0.299 + rgb(3) * 0.587 + rgb(5) * 0.114 > 150 ? "#111" : "#fff";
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
