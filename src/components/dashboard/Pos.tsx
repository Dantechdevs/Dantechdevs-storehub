import { useEffect, useMemo, useRef, useState } from "react";

import { api } from "@/lib/api/client";
import { couponService } from "@/lib/api/services/coupons";
import { customerService, describeApiError, inventoryService, orderService, productService, type Customer, type Order, type Product, type StockLevel } from "@/lib/api";
import { getAll } from "@/lib/api/client";
import { restaurantService, type RestaurantTable } from "@/lib/api/services/restaurant";

import { serialService, type Unit } from "@/lib/api/services/serials";

type Pay = "cash" | "mpesa";
const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
const box = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const main = "rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
const soft = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50";

export function Pos({ onDone, restaurant = false }: { onDone: () => void; restaurant?: boolean }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [stock, setStock] = useState<Record<string, number>>({});
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [location, setLocation] = useState<string | number>("");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customer, setCustomer] = useState("");
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [pay, setPay] = useState<Pay>("cash");
  const [tendered, setTendered] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ order: Order; change: number; waiting: boolean } | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [rx, setRx] = useState("");
  const key = useRef(crypto.randomUUID());
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [table, setTable] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<{ number: string; table: string } | null>(null);

  useEffect(() => {
    getAll<Product>("products").then(setProducts).catch((e) => setError(describeApiError(e)));
    serialService.available().then((r) => setUnits(r.data)).catch((e) => setError(describeApiError(e)));
    customerService.list().then((r) => setCustomers(r.data)).catch(() => {});
    if (restaurant) restaurantService.tables().then(setTables).catch(() => {});
    inventoryService.locations().then(async (l) => {
      const id = l.data[0]?.id;
      if (id === undefined) return setError("Add a stock location first (Inventory).");
      setLocation(id);
      const rows = await getAll<StockLevel>("inventory");
      const map: Record<string, number> = {};
      rows.filter((r) => r.location_id === id).forEach((r) => (map[String(r.product_id)] = r.quantity));
      setStock(map);
    }).catch((e) => setError(describeApiError(e)));
  }, [restaurant]);

  const lines = useMemo(() => products.filter((p) => cart[String(p.id)]).map((p) => ({ p, n: cart[String(p.id)]! })), [products, cart]);
  const subtotal = lines.reduce((t, l) => t + Number(l.p.selling_price) * l.n, 0);
  const total = Math.max(0, subtotal - (discount?.amount ?? 0));
  const change = Number(tendered) - total;
  const unitsOf = (id: string | number) => units.filter((u) => String(u.product_id) === String(id));
  const serialsFor = (id: string | number, n: number) => Array.from({ length: n }, (_, i) => picked[`${id}:${i}`]).filter((v): v is number => !!v);
  const serialsReady = lines.every((l) => unitsOf(l.p.id).length === 0 || new Set(serialsFor(l.p.id, l.n)).size === l.n);
  const needsRx = lines.some((l) => l.p.prescription_only);
  const canPay = (!needsRx || !!rx.trim()) && serialsReady && lines.length > 0 && !busy && (pay === "mpesa" ? /^(\+?254|0)[17][0-9]{8}$/.test(phone) : Number(tendered) >= total);

  function setQty(p: Product, n: number) {
    const max = stock[String(p.id)] ?? 0;
    setDiscount(null);
    setCart((c) => {
      const next = { ...c };
      if (n <= 0) delete next[String(p.id)];
      else next[String(p.id)] = Math.min(n, max);
      return next;
    });
  }
  async function applyCoupon() {
    setError("");
    try {
      const r = await couponService.check(code, subtotal.toFixed(2));
      setDiscount({ code: r.data.code, amount: Number(r.data.discount) });
    } catch (e) { setError(describeApiError(e)); }
  }
  async function sell() {
    setBusy(true);
    setError("");
    try {
      const body = { location_id: location, items: lines.map((l) => ({ product_id: l.p.id, quantity: l.n, serial_ids: serialsFor(l.p.id, l.n) })), ...(customer ? { customer_id: Number(customer) } : {}), ...(table ? { table_id: Number(table), ...(note.trim() ? { kitchen_note: note.trim() } : {}) } : {}), ...(discount ? { coupon_code: discount.code } : {}), ...(needsRx ? { prescription_ref: rx.trim() } : {}) };
      const created = (await orderService.create(body as never, key.current)).data;
      if (pay === "cash") {
        await api.post(`orders/${created.id}/pay-cash`);
        const finished = (await orderService.complete(created.id)).data;
        setDone({ order: finished, change: Math.max(0, change), waiting: false });
      } else {
        const payment = (await orderService.pay(created.id, phone)).data;
        setDone({ order: created, change: 0, waiting: true });
        for (let i = 0; i < 20; i++) {
          await new Promise((r) => setTimeout(r, 4000));
          await api.post(`payments/${payment.id}/verify`).catch(() => {});
          const fresh = (await orderService.get(created.id)).data;
          if (fresh.payment_status === "paid") {
            const finished = (await orderService.complete(created.id)).data;
            return setDone({ order: finished, change: 0, waiting: false });
          }
        }
        setError("No M-Pesa confirmation yet. Check the Orders page in a minute.");
      }
    } catch (e) { setError(describeApiError(e)); } finally { setBusy(false); }
  }
  /** Restaurant: the order goes to the kitchen now and is paid later from the Tables page. */
  async function sendToKitchen() {
    setBusy(true);
    setError("");
    try {
      const body = { location_id: location, table_id: Number(table), ...(note.trim() ? { kitchen_note: note.trim() } : {}), ...(customer ? { customer_id: Number(customer) } : {}), ...(discount ? { coupon_code: discount.code } : {}), items: lines.map((l) => ({ product_id: l.p.id, quantity: l.n })) };
      const created = (await orderService.create(body as never, key.current)).data;
      setSent({ number: created.order_number, table: tables.find((t) => String(t.id) === table)?.name ?? "the table" });
    } catch (e) { setError(describeApiError(e)); } finally { setBusy(false); }
  }
  function reset() {
    key.current = crypto.randomUUID();
    setSent(null); setTable(""); setNote("");
    setRx(""); setPicked({}); serialService.available().then((r) => setUnits(r.data)).catch(() => {});
    setCart({}); setCustomer(""); setCode(""); setDiscount(null); setTendered(""); setPhone(""); setDone(null); setError("");
    onDone();
  }
  function print() {
    const win = window.open("", "_blank");
    if (!win || !done) return;
    const add = (t: string) => win.document.body.appendChild(Object.assign(win.document.createElement("p"), { textContent: t }));
    add(`Receipt ${done.order.order_number}`);
    lines.forEach((l) => add(`${l.n} × ${l.p.name} = ${ksh(Number(l.p.selling_price) * l.n)}`));
    add(`Total ${ksh(done.order.total)} (${pay})`);
    win.print();
  }

  if (sent) {
    return (
      <section className="card mx-auto max-w-md space-y-3 text-center">
        <h2>Sent to the kitchen ✓</h2>
        <p className="muted">{sent.number} for {sent.table}</p>
        <p>The customer pays later from the Tables page.</p>
        <button className={main} onClick={reset}>New order</button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="card mx-auto max-w-md space-y-3 text-center">
        <h2>{done.waiting ? "Waiting for M-Pesa…" : "Sale complete ✓"}</h2>
        <p className="text-3xl font-bold">{ksh(done.order.total)}</p>
        <p className="muted">{done.order.order_number}</p>
        {done.waiting ? <p role="status">Ask the customer to enter their M-Pesa PIN.</p> : null}
        {!done.waiting && pay === "cash" ? <p>Change to give: <strong>{ksh(done.change)}</strong></p> : null}
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        <p className="flex justify-center gap-2">
          {!done.waiting ? <button className={soft} onClick={print}>Print receipt</button> : null}
          <button className={main} disabled={done.waiting && busy} onClick={reset}>New sale</button>
        </p>
      </section>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <section className="card space-y-3">
        <input className={box} type="search" aria-label="Search products" placeholder="Search or scan a product name" value={q} onChange={(e) => setQ(e.target.value.includes("?q=") ? decodeURIComponent(e.target.value.split("?q=")[1]!) : e.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase())).map((p) => {
            const left = stock[String(p.id)] ?? 0;
            return (
              <button key={p.id} className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-indigo-400 disabled:opacity-40" disabled={left <= (cart[String(p.id)] ?? 0)} onClick={() => setQty(p, (cart[String(p.id)] ?? 0) + 1)}>
                <strong className="block">{p.name}</strong>
                <span className="block">{ksh(p.selling_price)}</span>
                <span className={left <= 5 ? "suspended" : "muted"}>{left} in stock</span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="card space-y-3 self-start lg:sticky lg:top-4">
        <h2>Current sale</h2>
        {lines.length === 0 ? <p className="muted">Tap products to add them.</p> : null}
        {lines.map(({ p, n }) => (
          <div key={p.id} className="space-y-1">
          <div className="row">
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            <span className="flex items-center gap-1">
              <button className={soft} aria-label={`One less ${p.name}`} onClick={() => setQty(p, n - 1)}>−</button>{n}
              <button className={soft} aria-label={`One more ${p.name}`} disabled={n >= (stock[String(p.id)] ?? 0)} onClick={() => setQty(p, n + 1)}>+</button>
            </span>
            <strong className="w-24 text-right">{ksh(Number(p.selling_price) * n)}</strong>
          </div>
          {unitsOf(p.id).length > 0 ? Array.from({ length: n }, (_, i) => (
            <select key={i} className={box} aria-label={`Serial ${i + 1} for ${p.name}`} value={picked[`${p.id}:${i}`] ?? ""} onChange={(e) => setPicked((s) => ({ ...s, [`${p.id}:${i}`]: Number(e.target.value) }))}>
              <option value="">Pick serial / IMEI</option>
              {unitsOf(p.id).map((u) => <option key={u.id} value={u.id}>{u.serial}</option>)}
            </select>
          )) : null}
          </div>
        ))}
        <select className={box} aria-label="Customer" value={customer} onChange={(e) => setCustomer(e.target.value)}>
          <option value="">Walk-in customer</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {restaurant ? (
          <>
            <select className={box} aria-label="Table" value={table} onChange={(e) => setTable(e.target.value)}>
              <option value="">No table (takeaway)</option>
              {tables.map((t) => <option key={t.id} value={t.id}>{t.name}{t.occupied ? " (occupied)" : ""}</option>)}
            </select>
            {table ? <input className={box} aria-label="Kitchen note" maxLength={200} placeholder="Note for the kitchen (optional)" value={note} onChange={(e) => setNote(e.target.value)} /> : null}
          </>
        ) : null}
        {needsRx ? <input className={box} aria-label="Prescription reference" maxLength={120} placeholder="Prescription: prescriber and number (required)" value={rx} onChange={(e) => setRx(e.target.value)} /> : null}
        <div className="flex gap-2">
          <input className={box} aria-label="Coupon code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className={soft} disabled={!code || subtotal === 0} onClick={() => void applyCoupon()}>Apply</button>
        </div>
        <p className="row"><span>Subtotal</span><span>{ksh(subtotal)}</span></p>
        {discount ? <p className="row active"><span>Discount ({discount.code})</span><span>− {ksh(discount.amount)}</span></p> : null}
        <p className="row text-xl font-bold"><span>Total</span><span>{ksh(total)}</span></p>
        <div className="grid grid-cols-2 gap-2">
          {(["cash", "mpesa"] as Pay[]).map((m) => <button key={m} className={pay === m ? main : soft} aria-pressed={pay === m} onClick={() => setPay(m)}>{m === "cash" ? "Cash" : "M-Pesa"}</button>)}
        </div>
        {pay === "cash" ? (
          <>
            <input className={box} type="number" min="0" aria-label="Cash received" placeholder="Cash received" value={tendered} onChange={(e) => setTendered(e.target.value)} />
            {Number(tendered) >= total && total > 0 ? <p>Change: <strong>{ksh(change)}</strong></p> : null}
          </>
        ) : <input className={box} aria-label="M-Pesa phone" placeholder="Customer phone, e.g. 0712345678" value={phone} onChange={(e) => setPhone(e.target.value)} />}
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        {restaurant && table ? <button className={`${soft} w-full`} disabled={lines.length === 0 || busy} onClick={() => void sendToKitchen()}>{busy ? "Sending…" : "Send to kitchen, pay later"}</button> : null}
        <button className={`${main} w-full`} disabled={!canPay} onClick={() => void sell()}>{busy ? "Processing…" : `Charge ${ksh(total)}`}</button>
      </section>
    </div>
  );
}
