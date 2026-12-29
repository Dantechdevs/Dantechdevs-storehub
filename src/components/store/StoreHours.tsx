import { useEffect, useState } from "react";

import type { ShopExtras } from "@/lib/api/services/settings";

const DAYS = [
  ["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"],
  ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"],
] as const;

/** "20:00" becomes "8:00 PM". */
function clock(t?: string | null) {
  if (!t) return "";
  const [h = 0, m = "00"] = t.split(":");
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? "AM" : "PM"}`;
}

/** Opening hours, with neighbouring days that share the same times joined into one line. */
export function StoreHours({ hours }: { hours: ShopExtras["hours"] }) {
  // Set after mounting, as the server may be on a different day from the shopper.
  const [today, setToday] = useState(-1);
  useEffect(() => setToday((new Date().getDay() + 6) % 7), []);

  const groups: { from: number; to: number; text: string }[] = [];
  DAYS.forEach(([day], i) => {
    const h = hours?.[day];
    if (!h) return;
    const text = h.closed ? "Closed" : `${clock(h.open)} – ${clock(h.close)}`;
    const last = groups[groups.length - 1];
    if (last && last.text === text && last.to === i - 1) last.to = i;
    else groups.push({ from: i, to: i, text });
  });
  if (!groups.length) return null;

  return (
    <dl className="mt-3 max-w-sm space-y-1 text-sm">
      {groups.map(({ from, to, text }) => {
        const now = today >= from && today <= to;
        const label = from === 0 && to === 6 ? "Every day"
          : from === to ? DAYS[from]![1] : `${DAYS[from]![1]} – ${DAYS[to]![1]}`;
        return (
          <div key={from} className={`flex justify-between gap-4 rounded-lg px-3 py-2 ${now ? "bg-slate-100 font-semibold" : ""}`}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        );
      })}
    </dl>
  );
}
