import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { BestSellers } from "@/components/dashboard/BestSellers";
import { customerService, type Order, type Product } from "@/lib/api";
import { reportService, type Analysis } from "@/lib/api/services/reports";

const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
const day = (d: Date) => d.toLocaleDateString("en-CA");

interface Props {
  can: (permission: string) => boolean;
  orders: Order[];
  products: Product[];
  low: { id: number | string; product_id: number | string; quantity: number }[];
  go: (view: "products" | "orders" | "reports" | "inventory") => void;
}

export function Home({ can, orders, products, low, go }: Props) {
  const manage = can("reports.view");
  const [days, setDays] = useState(7);
  const [report, setReport] = useState<Analysis | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!manage) return;
    const from = new Date();
    from.setDate(from.getDate() - (days - 1));
    setReport(null);
    reportService.analysis(day(from), day(new Date())).then((r) => setReport(r.data)).catch(() => setReport(null));
  }, [manage, days]);
  useEffect(() => {
    if (!can("customers.view")) return;
    customerService.list().then((r) => setNames(Object.fromEntries(r.data.map((c) => [String(c.id), c.name])))).catch(() => {});
  }, [can("customers.view")]);

  const change = (now: number, before: number) =>
    before > 0 ? `${now >= before ? "▲" : "▼"} ${Math.abs(((now - before) / before) * 100).toFixed(0)}% vs previous ${days} days` : "No earlier sales to compare";
  const kpis = report
    ? ([["Sales", report.totals.sales, report.previous.sales], ["Profit", report.totals.profit, report.previous.profit], ["Discounts given", report.totals.discounts, report.previous.discounts]] as const)
    : [];

  return (
    <>
      <section className="ai" style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", textAlign: "left" }}>
        <div>
          <strong className="block text-xl">Make your store stand out</strong>
          <span>Add products, share your store and watch your sales here.</span>
        </div>
        {can("catalog.manage") ? <button onClick={() => go("products")}>＋ Add product</button> : null}
      </section>

      {manage ? (
        <>
          <div className="row">
            <h2 className="font-semibold">Overview</h2>
            <p className="row">{[7, 30].map((d) => <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{days === d ? "● " : ""}Last {d} days</button>)}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {kpis.map(([label, now, before]) => (
              <section key={label} className="card">
                <p className="muted">{label}</p>
                <p className="text-2xl font-bold">{ksh(now)}</p>
                <p className={now >= before ? "active" : "suspended"}>{change(now, before)}</p>
              </section>
            ))}
          </div>
          {report?.owed && report.owed.invoices > 0 ? (
            <section className="card">
              <p className="muted">Customers owe you</p>
              <p className="text-2xl font-bold">{ksh(report.owed.amount)}</p>
              {report.owed.overdue_invoices > 0
                ? <p className="suspended">{ksh(report.owed.overdue_amount)} overdue</p>
                : <p className="muted">{report.owed.invoices} unpaid invoice{report.owed.invoices === 1 ? "" : "s"}</p>}
            </section>
          ) : null}
          <section className="card">
            <h2>Sales trend</h2>
            {report ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={report.daily}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} />
                  <YAxis width={60} />
                  <Tooltip />
                  <Area type="monotone" dataKey="sales" name="Sales (KSh)" stroke="#4f46e5" fill="#e0e7ff" />
                  <Area type="monotone" dataKey="profit" name="Profit (KSh)" stroke="#16a34a" fill="#dcfce7" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <p role="status" className="muted">No figures to show yet.</p>}
          </section>
          <BestSellers onAdd={() => go("products")} onOrders={() => go("orders")} onReports={() => go("reports")} />
        </>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {can("orders.view") ? <section className="card lg:col-span-2">
          <div className="row"><h2>Recent orders</h2><button onClick={() => go("orders")}>View all</button></div>
          <table>
            <thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Payment</th><th>Status</th></tr></thead>
            <tbody>
              {orders.slice(0, 6).map((o) => (
                <tr key={o.id}>
                  <td>{o.order_number}</td>
                  <td>{o.customer_id ? names[String(o.customer_id)] ?? "Customer" : "Walk-in"}</td>
                  <td>{ksh(o.total)}</td>
                  <td className={o.payment_status === "paid" ? "active" : "suspended"}>{o.payment_status}</td>
                  <td><span className="tag">{o.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {orders.length === 0 ? <p className="muted">No orders yet.</p> : null}
        </section> : null}
        {can("stock.view") ? <section className="card">
          <div className="row"><h2>Low stock</h2><button onClick={() => go("inventory")}>Restock</button></div>
          {low.slice(0, 6).map((l) => (
            <p key={l.id} className="row border-t py-2">
              <span>{products.find((p) => p.id === l.product_id)?.name ?? `Product #${l.product_id}`}</span>
              <span className="suspended">{l.quantity} left</span>
            </p>
          ))}
          {low.length === 0 ? <p className="muted">Nothing is running low.</p> : null}
        </section> : null}
      </div>
    </>
  );
}
