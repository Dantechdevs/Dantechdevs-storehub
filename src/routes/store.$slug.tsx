import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type CSSProperties } from "react";

import "@/components/superadmin/superadmin.css";
import "@/components/store/store.css";
import { describeApiError, storefrontService, type Paginated, type StoreCategory, type StoreInfo, type StoreProduct } from "@/lib/api";
import type { Day } from "@/lib/api/services/settings";
import { CartPanel, useCart } from "@/components/store/Cart";
import { DAYS } from "@/components/store/StoreProfile";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/store/$slug")({
  head: () => ({ meta: pageMeta("Online store", "Browse products.") }),
  component: StorePage,
});

// Layout uses plain divs on purpose: the dashboard stylesheet restyles aside, main, header and footer tags.
const tints = ["bg-rose-100 text-rose-300", "bg-indigo-100 text-indigo-300", "bg-emerald-100 text-emerald-300", "bg-amber-100 text-amber-300", "bg-cyan-100 text-cyan-300"];
const btn = "inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const brandBtn = `${btn} bg-[var(--b)] text-[var(--bt)] hover:brightness-110`;

/** Black or white text, whichever is easier to read on the brand colour. */
function readableOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#0f172a" : "#ffffff";
}

function openNow(info: StoreInfo | null) {
  const now = new Date();
  const day = (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as Day[])[now.getDay()]!;
  const h = info?.settings?.hours?.[day];
  if (!h) return null;
  const time = now.toTimeString().slice(0, 5);
  return !h.closed && !!h.open && !!h.close && time >= h.open && time < h.close;
}

const Icon = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

function StorePage() {
  const { slug } = Route.useParams();
  const shop = useCart(slug);
  const [info, setInfo] = useState<StoreInfo | null>(null);
  const [list, setList] = useState<Paginated<StoreProduct> | null>(null);
  const [cats, setCats] = useState<StoreCategory[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<number | null>(null);
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState<StoreProduct | null>(null);
  const [ready, setReady] = useState(false);

  // A product QR code opens the store with ?q=name. Read it after mounting, as the server has no window.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setSearch(q.get("q") ?? "");
    setCategory(Number(q.get("category")) || null);
    setSort(["name", "price_asc", "price_desc", "newest"].includes(q.get("sort") ?? "") ? q.get("sort")! : "name");
    setPage(Math.max(1, Number(q.get("page")) || 1));
    setReady(true);
  }, []);
  // Keep the address in step with the filters, so Back works and links can be shared.
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams();
    if (search) q.set("q", search);
    if (category) q.set("category", String(category));
    if (sort !== "name") q.set("sort", sort);
    if (page > 1) q.set("page", String(page));
    const text = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${text ? `?${text}` : ""}`);
  }, [ready, search, category, sort, page]);
  useEffect(() => { if (info?.name) document.title = `${info.name} · Online store`; }, [info?.name]);
  useEffect(() => {
    storefrontService.info(slug).then((r) => setInfo(r.data)).catch(() => setError("This store was not found."));
    storefrontService.categories(slug).then((r) => setCats(r.data.filter((c) => c.products_count > 0))).catch(() => setCats([]));
  }, [slug]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      storefrontService.products(slug, page, search, category, sort).then(setList).catch((e) => setError(describeApiError(e)));
    }, 250);
    return () => clearTimeout(timer);
  }, [ready, slug, page, search, category, sort]);
  useEffect(() => { if (shop.order) setOpen(true); }, [shop.order?.order_number]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); setView(null); } };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  const colour = /^#[0-9a-f]{6}$/i.test(info?.settings?.brand_colour ?? "") ? info!.settings!.brand_colour! : "#4f46e5";
  const theme = { "--b": colour, "--bt": readableOn(colour) } as CSSProperties;
  const money = (v: string) => `${info?.currency_code ?? "KES"} ${Number(v).toLocaleString("en-KE")}`;
  const count = shop.cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
  const inCart = (id: number) => shop.cart?.items.find((i) => i.product_id === id)?.quantity ?? 0;
  const status = openNow(info);
  const whatsapp = (info?.settings?.whatsapp ?? info?.phone ?? "").replace(/\D/g, "");
  const activeCat = cats.find((c) => c.id === category);
  const pick = (id: number | null) => { setCategory(id); setPage(1); };
  const statusBadge = status === null ? null : (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
      {status ? "● Open now" : "Closed now"}
    </span>
  );

  return (
    <div className="sa shop" style={{ display: "block", ...theme }}>
      <a href="#products" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">Skip to products</a>
      {/* Topbar */}
      <div className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            {info?.logo_url ? (
              <img src={info.logo_url} alt="" className="h-10 w-10 rounded-xl object-cover" />
            ) : (
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--b)] text-lg font-bold text-[var(--bt)]">{(info?.name ?? "S").charAt(0).toUpperCase()}</span>
            )}
            <span className="text-lg font-bold">{info?.name ?? "Store"}</span>
            <span className="hidden md:inline">{statusBadge}</span>
          </div>
          <div className="relative order-last w-full sm:order-none sm:mx-auto sm:w-auto sm:flex-1 sm:max-w-xl">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><Icon d="M21 21l-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z" /></span>
            <input aria-label="Search products" type="search" placeholder="Search products" value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="h-11 w-full rounded-full border border-slate-200 bg-slate-100 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-[var(--b)] focus:bg-white" />
          </div>
          <button onClick={() => setOpen(true)} aria-label={`Open cart, ${count} items`} className={`${brandBtn} relative ml-auto gap-2 rounded-full sm:ml-0`}>
            <Icon d="M6 6h15l-1.5 9h-12zM6 6L5 3H2M9 20a1 1 0 1 0 0-.01M18 20a1 1 0 1 0 0-.01" /> {shop.order ? "My order" : "Cart"}
            {count > 0 ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">{count}</span> : null}
          </button>
        </div>
      </div>

      {/* Hero: slim, so products stay on the first screen */}
      <div className="bg-[var(--b)] text-[var(--bt)]" style={{ backgroundImage: "linear-gradient(115deg, color-mix(in srgb, var(--b) 100%, black 12%), var(--b) 60%, color-mix(in srgb, var(--b) 85%, white 15%))" }}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6">
          <div className="min-w-0 space-y-2">
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{info?.name ?? ""}</h1>
            <p className="max-w-xl text-sm opacity-90 sm:text-base">{info?.description || "Browse our products and pay securely with M-Pesa."}</p>
            <div className="flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-full bg-white/20 px-3 py-1">🔒 Secure M-Pesa checkout</span>
              {info?.address ? <span className="rounded-full bg-white/20 px-3 py-1">📍 {info.address}</span> : null}
              <span className="md:hidden">{statusBadge}</span>
            </div>
          </div>
          {whatsapp ? (
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className={`${btn} bg-white text-slate-900 hover:bg-slate-100`}>Chat on WhatsApp</a>
          ) : null}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[240px_1fr]">
        {/* Sidebar */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div role="group" aria-label="Categories" className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="mb-2 hidden px-2 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:block">Categories</p>
            <div className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
              {[{ id: null, name: "All products", products_count: null as number | null }, ...cats].map((c) => {
                const on = category === c.id;
                return (
                  <button key={c.name} aria-pressed={on} onClick={() => pick(c.id)}
                    className={`flex flex-none items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${on ? "bg-[var(--b)] text-[var(--bt)]" : "text-slate-700 hover:bg-slate-100"}`}>
                    <span>{c.name}</span>
                    {c.products_count !== null ? <span className={`rounded-full px-2 text-xs ${on ? "bg-white/25" : "bg-slate-100 text-slate-500"}`}>{c.products_count}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
          {whatsapp || info?.phone ? (
            <div className="hidden rounded-2xl border border-slate-200 bg-white p-4 text-sm lg:block">
              <p className="font-semibold">Need help choosing?</p>
              <p className="mb-3 mt-1 text-slate-500">Talk to us and we will help you pick.</p>
              <div className="flex gap-2">
                {whatsapp ? <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className={`${brandBtn} h-9 flex-1`}>WhatsApp</a> : null}
                {info?.phone ? <a href={`tel:${info.phone}`} className={`${btn} h-9 flex-1 border border-slate-300`}>Call</a> : null}
              </div>
            </div>
          ) : null}
        </div>

        {/* Products */}
        <div id="products" className="min-w-0 space-y-4">
          {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{activeCat?.name ?? "All products"}</h2>
              <span className="text-sm text-slate-500">{list ? `${list.meta.total} ${list.meta.total === 1 ? "product" : "products"}` : ""}</span>
              {search ? <button className="rounded-full bg-slate-200 px-3 py-1 text-xs font-medium" onClick={() => setSearch("")}>“{search}” ✕</button> : null}
              {category !== null ? <button className="rounded-full bg-slate-200 px-3 py-1 text-xs font-medium" onClick={() => pick(null)}>{activeCat?.name} ✕</button> : null}
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-500">Sort
              <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900">
                <option value="name">Name A–Z</option><option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option><option value="newest">Newest</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
            {!list && !error ? Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" style={{ height: 280 }} />) : null}
            {list?.data.map((p) => {
              const n = inCart(p.id);
              return (
                <article key={p.id} className="product flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div aria-hidden={p.image_url ? undefined : "true"} onClick={() => setView(p)} className={`relative aspect-[4/3] w-full cursor-pointer overflow-hidden ${p.image_url ? "bg-white" : tints[p.id % tints.length]}`}>
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} loading="lazy" decoding="async" className="h-full w-full object-contain p-3" />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center text-5xl font-bold">{p.name.charAt(0).toUpperCase()}</span>
                    )}
                    {!p.in_stock ? <span className="absolute left-2 top-2 rounded-full bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">Sold out</span> : null}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-3">
                    <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug"><button className="text-left hover:underline" onClick={() => setView(p)}>{p.name}</button></h3>
                    <p className="text-lg font-bold">{money(p.price)}</p>
                    <div className="mt-auto">
                      {n > 0 ? (
                        <div className="flex h-10 items-center justify-between rounded-xl bg-slate-100 px-1">
                          <button className="grid h-9 w-9 place-items-center rounded-lg bg-white font-bold shadow-sm" aria-label={`One less ${p.name}`} disabled={shop.busy} onClick={() => void (n > 1 ? shop.add(p.id, n - 1) : shop.remove(p.id))}>−</button>
                          <span className="text-sm font-semibold">{n} in cart</span>
                          <button className="grid h-9 w-9 place-items-center rounded-lg bg-white font-bold shadow-sm" aria-label={`One more ${p.name}`} disabled={shop.busy || !p.in_stock} onClick={() => void shop.add(p.id, n + 1)}>+</button>
                        </div>
                      ) : (
                        <button className={`${brandBtn} w-full`} disabled={!p.in_stock || shop.busy || !!shop.order} onClick={() => void shop.add(p.id)}>
                          {p.in_stock ? "Add to cart" : "Out of stock"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {list && list.data.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-lg font-semibold">No products found</p>
              <p className="mt-1 text-slate-500">Try a different search or category.</p>
              <button className={`${brandBtn} mt-4`} onClick={() => { setSearch(""); pick(null); }}>Show all products</button>
            </div>
          ) : null}
          {list && list.meta.last_page > 1 ? (
            <div role="group" aria-label="Pages" className="flex items-center justify-center gap-3 pt-2">
              <button className={`${btn} border border-slate-300 bg-white`} disabled={page <= 1} onClick={() => { setPage(page - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Previous</button>
              <span className="text-sm text-slate-500">Page {page} of {list.meta.last_page}</span>
              <button className={`${btn} border border-slate-300 bg-white`} disabled={page >= list.meta.last_page} onClick={() => { setPage(page + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Next</button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-2 text-sm">
              <p className="text-base font-bold">{info?.name}</p>
              {info?.description ? <p className="text-slate-500">{info.description}</p> : null}
              {info?.address ? <p>📍 {info.address}</p> : null}
              {info?.phone ? <p>📞 <a className="underline" href={`tel:${info.phone}`}>{info.phone}</a></p> : null}
              {info?.email ? <p>✉️ <a className="underline" href={`mailto:${info.email}`}>{info.email}</a></p> : null}
              {info?.latitude && info?.longitude ? (
                <a className={`${brandBtn} mt-1 h-9`} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${info.latitude},${info.longitude}`}>Get directions</a>
              ) : null}
            </div>
            <div className="text-sm md:col-span-2">
              <p className="mb-2 text-base font-bold">Opening hours</p>
              <div className="grid gap-x-8 sm:grid-cols-2">
                {DAYS.map(([d, label]) => {
                  const h = info?.settings?.hours?.[d];
                  const today = (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as Day[])[new Date().getDay()] === d;
                  return (
                    <p key={d} className={`flex justify-between border-b border-slate-100 py-1.5 ${today ? "font-bold text-[var(--b)]" : "text-slate-600"}`}>
                      <span>{label}{today ? " (today)" : ""}</span>
                      <span>{!h ? "—" : h.closed ? "Closed" : `${h.open} – ${h.close}`}</span>
                    </p>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
            <span>© {new Date().getFullYear()} {info?.name ?? ""} · Powered by StoreHub</span>
            <span>🔒 Secure M-Pesa payments · Real-time stock</span>
          </div>
        </div>
      </div>

      {/* Product details */}
      {view ? (() => {
        const n = inCart(view.id);
        return (
          <div role="dialog" aria-modal="true" aria-label={view.name} className="fixed inset-0 z-50 grid place-items-end bg-slate-900/50 sm:place-items-center sm:p-4" onClick={() => setView(null)}>
            <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white sm:max-w-3xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
              <div className="grid sm:grid-cols-2">
                <div className={`relative aspect-square ${view.image_url ? "bg-white" : tints[view.id % tints.length]}`}>
                  {view.image_url ? <img src={view.image_url} alt={view.name} className="h-full w-full object-contain p-4" /> : <span className="absolute inset-0 grid place-items-center text-7xl font-bold">{view.name.charAt(0).toUpperCase()}</span>}
                </div>
                <div className="flex flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-xl font-bold leading-snug">{view.name}</h2>
                    <button aria-label="Close details" className="grid h-9 w-9 flex-none place-items-center rounded-full hover:bg-slate-100" onClick={() => setView(null)}>✕</button>
                  </div>
                  <p className="text-2xl font-bold">{money(view.price)}</p>
                  <p className={`text-sm font-medium ${view.in_stock ? "text-emerald-600" : "text-red-600"}`}>{view.in_stock ? "● In stock" : "● Out of stock"}</p>
                  <p className="whitespace-pre-line text-sm text-slate-600">{view.description || "No description yet."}</p>
                  <div className="mt-auto pt-2">
                    {n > 0 ? (
                      <div className="flex h-11 items-center justify-between rounded-xl bg-slate-100 px-1">
                        <button className="grid h-9 w-9 place-items-center rounded-lg bg-white font-bold shadow-sm" aria-label="One less" disabled={shop.busy} onClick={() => void (n > 1 ? shop.add(view.id, n - 1) : shop.remove(view.id))}>−</button>
                        <span className="font-semibold">{n} in cart</span>
                        <button className="grid h-9 w-9 place-items-center rounded-lg bg-white font-bold shadow-sm" aria-label="One more" disabled={shop.busy || !view.in_stock} onClick={() => void shop.add(view.id, n + 1)}>+</button>
                      </div>
                    ) : (
                      <button className={`${brandBtn} h-11 w-full`} disabled={!view.in_stock || shop.busy || !!shop.order} onClick={() => void shop.add(view.id)}>{view.in_stock ? "Add to cart" : "Out of stock"}</button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })() : null}

      {/* Phone cart bar: the cart is always one tap away */}
      {count > 0 && !open && !view ? (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 sm:hidden">
          <button onClick={() => setOpen(true)} className={`${brandBtn} h-12 w-full justify-between shadow-lg`}>
            <span>View cart ({count})</span><span>{shop.cart?.currency_code} {Number(shop.cart?.subtotal ?? 0).toLocaleString("en-KE")}</span>
          </button>
        </div>
      ) : null}
      <div className="h-16 sm:hidden" />

      {/* Cart drawer */}
      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Your cart" className="fixed inset-0 z-50 flex justify-end bg-slate-900/50" onClick={() => setOpen(false)}>
          <div className="flex h-full w-full max-w-md flex-col bg-slate-50" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
              <strong className="text-lg">{shop.order ? "Your order" : "Your cart"}</strong>
              <button aria-label="Close cart" className="grid h-9 w-9 place-items-center rounded-full hover:bg-slate-100" onClick={() => setOpen(false)}>✕</button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {!shop.cart?.items.length && !shop.order ? <p className="py-16 text-center text-slate-500">Your cart is empty.</p> : null}
              <CartPanel shop={shop} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
