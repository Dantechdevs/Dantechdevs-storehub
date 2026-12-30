import { useEffect, useState } from "react";

import { describeApiError } from "@/lib/api";
import { reportService, type Analysis, type ProductRow } from "@/lib/api/services/reports";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
const back = (n: number) => new Date(Date.parse(today()) - n * 86400000).toISOString().slice(0, 10);
const presets = [
  ["Today", today], ["Last 7 days", () => back(6)], ["This month", () => today().slice(0, 8) + "01"],
] as const;

export function ReportsPanel() {
  const [from, setFrom] = useState(presets[2][1]);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<Analysis | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setData(null);
    setError("");
    if (!from || !to) return;
    reportService.analysis(from, to)
      .then((r) => current && setData(r.data))
      .catch((e) => current && setError(describeApiError(e)));
    return () => { current = false; };
  }, [from, to]);

  const money = (n: number) =>
    `${!data || data.currency_code === "KES" ? "KSh" : data.currency_code} ${n.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
  const change = (now: number, before: number) => {
    if (!before) return "Nothing to compare with";
    const pct = Math.round(((now - before) / Math.abs(before)) * 100);
    return `${pct >= 0 ? "Up" : "Down"} ${Math.abs(pct)}% on the period before`;
  };

  const table = (title: string, rows: ProductRow[], empty: string) => (
    <section className="card overflow-x-auto">
      <h3 className="mb-2 font-bold">{title}</h3>
      {rows.length === 0 ? <p className="muted text-sm">{empty}</p> : (
        <table className="w-full text-sm">
          <thead><tr className="muted text-left"><th>Product</th><th className="text-right">Sold</th>
            <th className="text-right">Sales</th><th className="text-right">Profit or loss</th></tr></thead>
          <tbody>{rows.map((p, i) => (
            <tr key={i} className="border-t">
              <td className="py-2">{p.name}</td>
              <td className="text-right">{p.quantity}</td>
              <td className="text-right">{money(p.sales)}</td>
              <td className={`text-right font-semibold ${p.profit < 0 ? "text-red-600" : ""}`}>
                {money(p.profit)}{p.uncosted ? " *" : ""}
              </td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </section>
  );

  const top = (key: "quantity" | "profit") =>
    [...(data?.products ?? [])].filter((p) => p[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 5);
  const losses = (data?.products ?? []).filter((p) => p.profit < 0).sort((a, b) => a.profit - b.profit);
  const peak = Math.max(1, ...(data?.daily ?? []).map((d) => d.sales));
  const t = data?.totals;

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold">Reports</h2>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {presets.map(([label, start]) => (
          <button key={label} type="button" aria-pressed={from === start() && to === today()}
            className="rounded-lg border px-3 py-2 aria-pressed:bg-slate-900 aria-pressed:text-white"
            onClick={() => { setFrom(start()); setTo(today()); }}>{label}</button>
        ))}
        <label>From <input type="date" className="rounded-lg border px-2 py-1" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To <input type="date" className="rounded-lg border px-2 py-1" value={to} min={from} max={today()} onChange={(e) => setTo(e.target.value)} /></label>
      </div>

      {error ? <p role="alert" className="suspended">{error}</p> : null}
      {!data && !error ? <p className="muted">Loading…</p> : null}

      {data && t ? (
        <>
          <section className="card">
            <p className="muted text-sm">{t.profit < 0 ? "Gross loss" : "Gross profit"}</p>
            <p className={`text-4xl font-bold ${t.profit < 0 ? "text-red-600" : "text-emerald-600"}`}>{money(Math.abs(t.profit))}</p>
            <p className="muted text-sm">{change(t.profit, data.previous.profit)}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {([["Sales", t.sales], ["Cost of goods", t.cost], ["Discounts", t.discounts],
                ["Lost on loss-making products", -losses.reduce((s, p) => s + p.profit, 0)]] as const).map(([k, v]) => (
                <div key={k}><dt className="muted text-sm">{k}</dt><dd className="font-bold">{money(v)}</dd></div>
              ))}
            </dl>
            <p className="muted mt-2 text-sm">Sales: {change(t.sales, data.previous.sales).toLowerCase()}.</p>
          </section>

          {data.owed && data.owed.invoices > 0 ? (
            <section className="card">
              <p className="muted text-sm">Customers owe you (all unpaid invoices)</p>
              <p className="text-2xl font-bold">{money(data.owed.amount)}</p>
              <p className="muted text-sm">{data.owed.invoices} unpaid invoice{data.owed.invoices === 1 ? "" : "s"}</p>
              {data.owed.overdue_invoices > 0 ? <p className="suspended text-sm">{money(data.owed.overdue_amount)} is overdue ({data.owed.overdue_invoices})</p> : null}
            </section>
          ) : null}

          <section className="card">
            <h3 className="mb-2 font-bold">Sales by day</h3>
            <div className="flex h-32 items-end gap-px">
              {data.daily.map((d) => (
                <div key={d.date} title={`${d.date}: sales ${money(d.sales)}, profit ${money(d.profit)}`}
                  className={`flex-1 ${d.profit < 0 ? "bg-red-500" : "bg-emerald-500"}`}
                  style={{ height: `${(d.sales / peak) * 100}%` }} />
              ))}
            </div>
            <p className="muted mt-2 text-sm">Red marks a day that made a loss. Point at a bar for its figures.</p>
          </section>

          {table("Best sellers by quantity", top("quantity"), "No sales in this period.")}
          {table("Most profitable products", top("profit"), "No profitable sales in this period.")}
          {table("Products sold at a loss", losses, "No products made a loss in this period.")}

          <p className="muted text-sm">
            Gross profit is sales minus cost of goods; rent, wages and other expenses are not taken off. Cancelled orders and invoices are left out; unpaid ones are counted. Quotations are not sales.
            {t.uncosted_sales > 0 ? ` * ${money(t.uncosted_sales)} of sales have no cost price, so their profit is not counted.` : ""}
          </p>
        </>
      ) : null}
    </div>
  );
}
