import { useEffect, useState } from "react";

import { describeApiError, type Product } from "@/lib/api";
import { getAll } from "@/lib/api/client";
import { prescriptionService, type PrescriptionSale } from "@/lib/api/services/prescriptions";

const box = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";

export function Prescriptions({ canManage }: { canManage: boolean }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<PrescriptionSale[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  const load = () => getAll<Product>("products").then(setProducts).catch((e) => setError(describeApiError(e)));
  useEffect(() => {
    void load();
    prescriptionService.register().then((r) => setSales(r.data)).catch((e) => setError(describeApiError(e)));
  }, []);

  async function mark(p: Product, flag: boolean) {
    setError("");
    try {
      await prescriptionService.mark(Number(p.id), flag);
    } catch (e) { setError(describeApiError(e)); }
    await load();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {error ? <p role="alert" className="suspended lg:col-span-2">{error}</p> : null}
      {canManage ? (
        <section className="card space-y-2 self-start">
          <h2>Prescription-only medicines</h2>
          <p className="muted">Ticked items cannot be bought online. The till asks for a prescription reference.</p>
          <input className={box} type="search" aria-label="Search medicines" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="max-h-96 space-y-1 overflow-y-auto">
            {products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).map((p) => (
              <label key={p.id} className="flex items-center gap-2">
                <input type="checkbox" checked={!!p.prescription_only} onChange={(e) => void mark(p, e.target.checked)} />
                {p.name}
              </label>
            ))}
          </div>
        </section>
      ) : null}
      <section className="card space-y-2 self-start">
        <h2>Prescription register</h2>
        {sales.length === 0 ? <p className="muted">No prescription sales yet.</p> : null}
        {sales.map((s) => (
          <div key={s.order_number}>
            <p><strong>{s.items}</strong></p>
            <p className="muted">{s.sold_on} · {s.order_number} · {s.reference}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
