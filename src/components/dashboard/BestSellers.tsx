import { useEffect, useState } from "react";

import { reportService, type ProductRow } from "@/lib/api/services/reports";

const day = (d: Date) => d.toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
const tints = ["#fce7f3", "#e0e7ff", "#dcfce7", "#fef3c7", "#cffafe"];

export function BestSellers({ onAdd, onOrders, onReports }: { onAdd: () => void; onOrders: () => void; onReports: () => void }) {
  const [rows, setRows] = useState<ProductRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const from = new Date();
    from.setDate(from.getDate() - 29);
    reportService.analysis(day(from), day(new Date()))
      .then((r) => setRows([...r.data.products].sort((a, b) => b.quantity - a.quantity).slice(0, 5)))
      .catch(() => setFailed(true));
  }, []);
  const most = Math.max(1, ...(rows ?? []).map((r) => r.quantity));

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card lg:col-span-2">
        <div className="row"><h2>Best-selling products · last 30 days</h2><button onClick={onReports}>View all</button></div>
        {failed ? <p className="muted">Sales figures could not be loaded.</p> : !rows ? <p role="status">Loading…</p> : null}
        {rows?.length === 0 ? <p className="muted">No sales in the last 30 days.</p> : null}
        {rows?.map((p, i) => (
          <div key={p.name} className="flex items-center gap-3 border-t py-3">
            <span aria-hidden="true" className="grid h-11 w-11 flex-none place-items-center rounded-lg text-lg font-bold text-slate-700" style={{ background: tints[i] }}>
              {p.name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate">{p.name}</strong>
              <span className="block h-1.5 rounded-full bg-indigo-500" style={{ width: `${(p.quantity / most) * 100}%` }} />
              <span className="muted">{p.quantity} sold</span>
            </span>
            <strong>KSh {Number(p.sales).toLocaleString("en-KE")}</strong>
          </div>
        ))}
      </section>
      <section className="card">
        <h2>Quick actions</h2>
        <div className="grid gap-2">
          <button onClick={onAdd}>＋ Add product</button>
          <button onClick={onOrders}>Manage orders</button>
          <button onClick={onReports}>View reports</button>
        </div>
      </section>
    </div>
  );
}
