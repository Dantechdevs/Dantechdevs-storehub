import { useEffect, useState } from "react";

import { QrLink } from "@/components/dashboard/QrLink";
import { Input } from "@/components/ui/input";
import { describeApiError, productService, type Product } from "@/lib/api";

export function ProductsPanel({ storeUrl }: { storeUrl: string }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      productService.list({ search, per_page: 50 })
        .then((r) => (setProducts(r.data), setError("")))
        .catch((e) => setError(describeApiError(e)));
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <section className="card space-y-3">
      <h2>Products</h2>
      <p className="muted">Print a product’s QR code for your shelf or poster. Scanning it opens that product in your online store.</p>
      <Input aria-label="Search products" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
      {error ? <p role="alert" className="suspended">{error}</p> : null}
      {!products && !error ? <p role="status">Loading…</p> : null}
      {products?.map((p) => (
        <div key={p.id} className="row">
          <span><strong>{p.name}</strong> <span className="muted">{p.sku} · KSh {Number(p.selling_price).toLocaleString("en-KE")}</span></span>
          {storeUrl ? <QrLink url={`${storeUrl}?q=${encodeURIComponent(p.name)}`} title={p.name} file={p.name} /> : null}
        </div>
      ))}
      {products && products.length === 0 ? <p className="muted">No products found.</p> : null}
    </section>
  );
}
