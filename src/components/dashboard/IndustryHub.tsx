import { useEffect, useState } from "react";

import { api } from "@/lib/api/client";

interface Hub {
  type: string | null;
  hub: string | null;
  categories: { name: string; products: number; units: number; low: number }[];
}

export function IndustryHub() {
  const [data, setData] = useState<Hub | null>(null);
  useEffect(() => {
    api.get<{ data: Hub }>("my-store/hub").then((r) => setData(r.data)).catch(() => setData(null));
  }, []);
  if (!data?.hub) return null;

  return (
    <section className="card">
      <h2 className="text-xl font-bold">{data.hub}</h2>
      <p className="muted">{data.type === "restaurant" ? "Menu and stock by category" : "Stock by category"}</p>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {data.categories.map((c) => (
          <div key={c.name} className="rounded-lg border p-3">
            <p className="font-semibold">{c.name}</p>
            <p className="muted">{c.products} {data.type === "restaurant" ? "items" : "products"} · {c.units} in stock</p>
            <p className={c.low > 0 ? "suspended" : "active"}>{c.low > 0 ? `${c.low} running low` : "Stock OK"}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

