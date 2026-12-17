import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import "@/components/superadmin/superadmin.css";
import { describeApiError, storefrontService, type Paginated, type StoreInfo, type StoreProduct } from "@/lib/api";
import { StoreHeader, StoreVisit } from "@/components/store/StoreProfile";
import { CartPanel, useCart } from "@/components/store/Cart";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/store/$slug")({
  head: () => ({ meta: pageMeta("Online store", "Browse products.") }),
  component: StorePage,
});

function StorePage() {
  const { slug } = Route.useParams();
  const shop = useCart(slug);
  const [info, setInfo] = useState<StoreInfo | null>(null);
  const [list, setList] = useState<Paginated<StoreProduct> | null>(null);
  const [search, setSearch] = useState("");
  // A product QR code opens the store with ?q=name. Read it after mounting, as the server has no window.
  useEffect(() => setSearch(new URLSearchParams(window.location.search).get("q") ?? ""), []);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    storefrontService.info(slug).then((r) => setInfo(r.data)).catch(() => setError("This store was not found."));
  }, [slug]);

  useEffect(() => {
    // Wait a moment after typing so each key press is not a request.
    const timer = setTimeout(() => {
      storefrontService
        .products(slug, page, search)
        .then(setList)
        .catch((e) => setError(describeApiError(e)));
    }, 250);
    return () => clearTimeout(timer);
  }, [slug, page, search]);

  const money = (v: string) => `${info?.currency_code ?? "KES"} ${Number(v).toLocaleString("en-KE")}`;

  return (
    <div className="sa" style={{ display: "block" }}>
      <StoreHeader info={info}>
        <input
          aria-label="Search products"
          placeholder="Search products"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          style={{ padding: "8px 14px", borderRadius: 8, color: "#111", background: "#fff" }}
        />
      </StoreHeader>
      <main style={{ maxWidth: 1000, margin: "0 auto", padding: 24 }}>
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        <CartPanel shop={shop} />
        {!list && !error ? <p role="status">Loading…</p> : null}
        <div className="stats" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))" }}>
          {list?.data.map((p) => (
            <article key={p.id} className="card">
              <h2>{p.name}</h2>
              {p.description ? <p className="muted">{p.description}</p> : null}
              <p className="row"><strong>{money(p.price)}</strong><span className={p.in_stock ? "active" : "suspended"}>{p.in_stock ? "In stock" : "Out of stock"}</span></p>
              {!shop.order ? (
                <button disabled={!p.in_stock || shop.busy} onClick={() => void shop.add(p.id)}>Add to cart</button>
              ) : null}
            </article>
          ))}
        </div>
        {list && list.data.length === 0 ? <p className="muted">No products found.</p> : null}
        {list && list.meta.last_page > 1 ? (
          <div className="row" style={{ marginTop: 16 }}>
            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page} of {list.meta.last_page}</span>
            <button disabled={page >= list.meta.last_page} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        ) : null}
        <StoreVisit info={info} />
        {shop.cart?.items.length ? (
          <a href="#cart" className="card" style={{ position: "fixed", right: 16, bottom: 16 }}>
            View cart ({shop.cart.items.reduce((n, i) => n + i.quantity, 0)})
          </a>
        ) : null}
      </main>
    </div>
  );
}
