import { useEffect, useState } from "react";

import { describeApiError, type Product } from "@/lib/api";
import { getAll } from "@/lib/api/client";
import { serialService, type Lookup } from "@/lib/api/services/serials";

const box = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const main = "rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";

export function Serials({ canManage }: { canManage: boolean }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Lookup | null>(null);
  const [product, setProduct] = useState("");
  const [months, setMonths] = useState("");
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    getAll<Product>("products").then(setProducts).catch((e) => setMessage(describeApiError(e)));
  }, []);

  async function search() {
    setMessage(""); setFound(null);
    try { setFound((await serialService.lookup(q)).data); } catch (e) { setMessage(describeApiError(e)); }
  }
  async function save() {
    setMessage("");
    try {
      const serials = text.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
      const r = await serialService.add({ product_id: Number(product), serials, ...(months ? { warranty_months: Number(months) } : {}) });
      setText("");
      setMessage(`Saved. ${r.data.added} unit(s) added.`);
    } catch (e) { setMessage(describeApiError(e)); }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card space-y-3 self-start">
        <h2>Warranty lookup</h2>
        <input className={box} aria-label="Serial or IMEI" placeholder="Serial or IMEI" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={main} disabled={!q.trim()} onClick={() => void search()}>Search</button>
        {found ? (
          <div>
            <p><strong>{found.product}</strong> ({found.serial})</p>
            {found.sold_on ? <p>Sold {found.sold_on} to {found.customer ?? "a walk-in customer"}, {found.order_number}</p> : <p>Not sold yet.</p>}
            {found.sold_on ? <p>{found.warranty_ends_on ? `${found.covered ? "Covered until" : "Warranty ended"} ${found.warranty_ends_on}` : "No warranty"}</p> : null}
          </div>
        ) : null}
      </section>
      {canManage ? (
        <section className="card space-y-3">
          <h2>Add serials and warranty</h2>
          <select className={box} aria-label="Product" value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">Choose a product</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input className={box} type="number" min="0" max="120" aria-label="Warranty months" placeholder="Warranty months (blank keeps current)" value={months} onChange={(e) => setMonths(e.target.value)} />
          <textarea className={box} rows={5} aria-label="Serials" placeholder="One serial or IMEI per line" value={text} onChange={(e) => setText(e.target.value)} />
          <button className={main} disabled={!product} onClick={() => void save()}>Save</button>
        </section>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
    </div>
  );
}
