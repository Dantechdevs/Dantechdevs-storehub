import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import "@/components/superadmin/superadmin.css";
import "@/components/store/store.css";
import { describeApiError, storefrontService, type Paginated, type StoreInfo, type StoreCategory, type StoreProduct } from "@/lib/api";
import { StoreHeader, StoreVisit } from "@/components/store/StoreProfile";
import { CartPanel, useCart } from "@/components/store/Cart";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/store/$slug")({
  head: () => ({ meta: pageMeta("Online store", "Browse products.") }),
  component: StorePage,
});

const tints = ["bg-rose-100 text-rose-400", "bg-indigo-100 text-indigo-400", "bg-emerald-100 text-emerald-500", "bg-amber-100 text-amber-500", "bg-cyan-100 text-cyan-500"];
const btn = "rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

function StorePage() {
  const { slug } = Route.useParams();
  const shop = useCart(slug);
  const [info, setInfo] = useState<StoreInfo | null>(null);
  const [list, setList] = useState<Paginated<StoreProduct> | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [cats, setCats] = useState<StoreCategory[]>([]);
  const [category, setCategory] = useState<number | null>(null);
  const [sort, setSort] = useState("name");
  const pick = (id: number | null) => (setCategory(id), setPage(1));
  // A product QR code opens the store with ?q=name. Read it after mounting, as the server has no window.
  useEffect(() => setSearch(new URLSearchParams(window.location.search).get("q") ?? ""), []);

  useEffect(() => {
    storefrontService.info(slug).then((r) => setInfo(r.data)).catch(() => setError("This store was not found."));
    storefrontService.categories(slug).then((r) => setCats(r.data)).catch(() => setCats([]));
  }, [slug]);
  useEffect(() => {
    // Wait a moment after typing so each key press is not a request.
    const timer = setTimeout(() => {
      storefrontService.products(slug, page, search, category, sort).then(setList).catch((e) => setError(describeApiError(e)));
    }, 250);
    return () => clearTimeout(timer);
  }, [slug, page, search, category, sort]);
  // Show the order as soon as checkout creates it, and let Escape close the cart.
  useEffect(() => { if (shop.order) setOpen(true); }, [shop.order?.order_number]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  const money = (v: string) => `${info?.currency_code ?? "KES"} ${Number(v).toLocaleString("en-KE")}`;
  const count = shop.cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
  const inCart = (id: number) => shop.cart?.items.find((i) => i.product_id === id)?.quantity ?? 0;

  return (
    <div className="sa shop" style={{ display: "block" }}>
      <StoreHeader info={info}>
        <div className="flex items-center gap-2">
          <input
            aria-label="Search products" type="search" placeholder="Search products" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-44 rounded-xl border-0 bg-white px-4 py-2.5 text-sm text-slate-900 sm:w-64"
          />
          <button onClick={() => setOpen(true)} className={`${btn} bg-white text-slate-900`} aria-label={`Open cart, ${count} items`}>
            🛒 Cart{count ? ` (${count})` : ""}
          </button>
        </div>
      </StoreHeader>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[230px_1fr]">
        {cats.length > 0 ? (
          <aside aria-label="Categories" className="lg:sticky lg:top-4 lg:self-start">
            <h2 className="mb-2 hidden text-sm font-semibold uppercase tracking-wide text-slate-500 lg:block">Categories</h2>
            <div className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {[{ id: null, name: "All products", products_count: null }, ...cats].map((c) => (
                <button key={c.name} aria-pressed={category === c.id} onClick={() => pick(c.id)}
                  className={`flex flex-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left text-sm font-medium transition ${category === c.id ? "bg-indigo-600 text-white" : c.products_count === 0 ? "bg-white text-slate-400 hover:bg-slate-100" : "bg-white text-slate-700 hover:bg-slate-100"}`}>
                  <span>{c.name}</span>{c.products_count !== null ? <span className="text-xs opacity-70">{c.products_count}</span> : null}
                </button>
              ))}
            </div>
          </aside>
        ) : null}
      <main className={`min-w-0 space-y-6 ${cats.length ? "lg:col-start-2" : "lg:col-span-2"}`}>
        {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p> : null}
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-500">{list ? `${list.meta.total} ${list.meta.total === 1 ? "product" : "products"}${search ? ` matching “${search}”` : ""}` : ""}</p>
          <select aria-label="Sort products" value={sort} onChange={(e) => (setSort(e.target.value), setPage(1))} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
            <option value="name">Name A–Z</option><option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option><option value="newest">Newest</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {!list && !error ? Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" />) : null}
          {list?.data.map((p) => {
            const n = inCart(p.id);
            return (
              <article key={p.id} className="product card flex flex-col overflow-hidden">
                <div aria-hidden={p.image_url ? undefined : "true"} className={`relative grid h-40 place-items-center text-6xl font-bold ${p.image_url ? "bg-white" : tints[p.id % tints.length]}`}>
                  {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" className="absolute inset-0 h-full w-full object-contain p-2" /> : p.name.charAt(0).toUpperCase()}
                  {!p.in_stock ? <span className="absolute left-3 top-3 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">Sold out</span> : null}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <h2 className="font-semibold leading-snug">{p.name}</h2>
                  {p.description ? <p className="line-clamp-2 text-sm text-slate-500">{p.description}</p> : null}
                  <p className="mt-auto text-lg font-bold">{money(p.price)}</p>
                  {n > 0 ? (
                    <div className="flex items-center justify-between rounded-xl bg-indigo-50 p-1">
                      <button className={`${btn} bg-white`} aria-label={`One less ${p.name}`} disabled={shop.busy} onClick={() => void (n > 1 ? shop.add(p.id, n - 1) : shop.remove(p.id))}>−</button>
                      <span className="font-semibold">{n} in cart</span>
                      <button className={`${btn} bg-white`} aria-label={`One more ${p.name}`} disabled={shop.busy || !p.in_stock} onClick={() => void shop.add(p.id, n + 1)}>+</button>
                    </div>
                  ) : (
                    <button className={`${btn} bg-indigo-600 text-white hover:bg-indigo-700`} disabled={!p.in_stock || shop.busy || !!shop.order} onClick={() => void shop.add(p.id)}>
                      {p.in_stock ? "Add to cart" : "Out of stock"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {list && list.data.length === 0 ? <p className="py-16 text-center text-slate-500">No products found{search ? `. Try a different search.` : "."}</p> : null}
        {list && list.meta.last_page > 1 ? (
          <nav className="flex items-center justify-center gap-4" aria-label="Pages">
            <button className={`${btn} border bg-white`} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-sm text-slate-500">Page {page} of {list.meta.last_page}</span>
            <button className={`${btn} border bg-white`} disabled={page >= list.meta.last_page} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        ) : null}
        <StoreVisit info={info} />
      </main>
      </div>

      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Your cart" className="fixed inset-0 z-50 flex justify-end bg-slate-900/50" onClick={() => setOpen(false)}>
          <div className="h-full w-full max-w-md space-y-3 overflow-y-auto bg-slate-50 p-4" onClick={(e) => e.stopPropagation()}>
            <button className={`${btn} border bg-white`} onClick={() => setOpen(false)}>← Keep shopping</button>
            {!shop.cart?.items.length && !shop.order ? <p className="py-16 text-center text-slate-500">Your cart is empty.</p> : null}
            <CartPanel shop={shop} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
