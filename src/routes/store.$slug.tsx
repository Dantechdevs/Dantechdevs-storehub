import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import "@/components/superadmin/superadmin.css";
import "@/components/store/store.css";
import { describeApiError, storefrontService, type Paginated, type StoreInfo, type StoreCategory, type StoreProduct } from "@/lib/api";
import { Icon, StoreFooter, brandVars, wrap } from "@/components/store/StoreLayout";
import { CategoryTiles, PromoCard, ShopCard, StoreBanner, StoreTop } from "@/components/store/StoreHome";
import { CartPanel, useCart } from "@/components/store/Cart";
import { BookingSection } from "@/components/store/Booking";
import { MobileCartBar, ProductModal, WhatsAppButton } from "@/components/store/StoreExtras";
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
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [cats, setCats] = useState<StoreCategory[]>([]);
  const [category, setCategory] = useState<number | null>(null);
  const [sort, setSort] = useState("name");
  const [detail, setDetail] = useState<StoreProduct | null>(null);
  const [featured, setFeatured] = useState<StoreProduct[]>([]);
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
  useEffect(() => {
    if (list && !search && category === null && page === 1) setFeatured(list.data.filter((p) => p.image_url).slice(0, 3));
  }, [list, search, category, page]);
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
  const activeCat = cats.find((c) => c.id === category);
  const chip = "inline-flex items-center gap-1.5 rounded-full bg-slate-200/70 px-3 py-1 text-xs font-medium text-slate-700";

  return (
    <div className="sa shop min-h-screen bg-slate-50 text-slate-900" style={{ display: "block", ...brandVars(info) }}>
      <StoreTop info={info} search={search} onSearch={(v) => { setSearch(v); setPage(1); }} count={count}
        hasOrder={!!shop.order} onCart={() => setOpen(true)} cats={cats} category={category} onPick={pick} />
      <StoreBanner info={info} featured={featured} />
      {(info?.settings as { shop_type?: string | null } | null | undefined)?.shop_type === "salon" ? (
        <section id="book" style={wrap} className="scroll-mt-32 px-4 pt-6"><BookingSection slug={slug} /></section>
      ) : null}
      <CategoryTiles cats={cats} category={category} onPick={pick} />

      <div style={wrap} className="grid gap-5 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_270px]">
        <div id="products" className="min-w-0 scroll-mt-32 space-y-4">
          {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{activeCat ? activeCat.name : "Featured Products"}</h2>
              {activeCat ? <button type="button" className={chip} onClick={() => pick(null)}>{activeCat.name}<Icon name="close" className="h-3 w-3" /></button> : null}
              {search ? <button type="button" className={chip} onClick={() => { setSearch(""); setPage(1); }}>“{search}”<Icon name="close" className="h-3 w-3" /></button> : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {([["name", "All"], ["newest", "New Arrivals"], ["sale", "On Sale"], ["price_asc", "Lowest Price"], ["price_desc", "Highest Price"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={sort === value} onClick={() => { setSort(value); setPage(1); }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${sort === value ? "bg-[var(--brand)] text-[var(--brand-ink)]" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{label}</button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            {!list && !error ? Array.from({ length: 8 }, (_, i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200" />) : null}
            {list?.data.map((p) => (
              <ShopCard key={p.id} p={p} price={money(p.price)} n={p.variants?.length ? p.variants.reduce((sum, v) => sum + inCart(v.id), 0) : inCart(p.id)} busy={shop.busy} locked={!!shop.order}
                onOpen={() => setDetail(p)} onAdd={(id) => void shop.add(id)} />
            ))}
          </div>

          {list && list.data.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-slate-100 text-slate-400"><Icon name="search" className="h-6 w-6" /></span>
              <p className="mt-3 font-semibold text-slate-900">No products found</p>
              <p className="text-sm text-slate-500">{search ? "Try a different search, or clear the filters." : "Nothing in this category yet."}</p>
              <button type="button" onClick={() => { setSearch(""); pick(null); }}
                className="mt-4 rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-[var(--brand-ink)]">Show all products</button>
            </div>
          ) : null}

          {list && list.meta.last_page > 1 ? (
            <div role="navigation" className="flex items-center justify-center gap-3 pt-2" aria-label="Pages">
              <button type="button" className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold transition hover:bg-slate-100 disabled:opacity-40" disabled={page <= 1}
                onClick={() => { setPage(page - 1); document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }); }}>← Previous</button>
              <span className="text-sm text-slate-500">Page {page} of {list.meta.last_page}</span>
              <button type="button" className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold transition hover:bg-slate-100 disabled:opacity-40" disabled={page >= list.meta.last_page}
                onClick={() => { setPage(page + 1); document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }); }}>Next →</button>
            </div>
          ) : null}
        </div>
        <PromoCard info={info} />
      </div>

      <section id="about" style={wrap} className="scroll-mt-32 px-4 pb-6">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-slate-100">
          <h2 className="text-lg font-bold">About {info?.name}</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">{info?.description || "Order online and pay with M-Pesa."}</p>
          {info?.address ? <p className="mt-2 text-sm text-slate-600">{info.address}</p> : null}
          {info?.phone ? <a href={`tel:${info.phone}`} className="mt-1 inline-block text-sm font-semibold text-[var(--brand)]">{info.phone}</a> : null}
        </div>
      </section>

      <StoreFooter info={info} />

      <WhatsAppButton info={info} product={detail?.name ?? null} lift={count > 0 && !open} />
      <MobileCartBar count={count} subtotal={shop.cart?.subtotal ?? null} currency={info?.currency_code ?? "KES"}
        hidden={open || !!detail} onOpen={() => setOpen(true)} />
      {detail ? (
        <ProductModal key={detail.id} p={detail} money={money} inCart={inCart} busy={shop.busy} locked={!!shop.order}
          onAdd={(id, q) => void shop.add(id, q)} onRemove={(id) => void shop.remove(id)}
          onViewCart={() => { setDetail(null); setOpen(true); }} onClose={() => setDetail(null)} />
      ) : null}

      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Your cart" className="fixed inset-0 z-50 flex justify-end bg-slate-900/50" onClick={() => setOpen(false)}>
          <div className="flex h-full w-full max-w-md flex-col bg-slate-50 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b bg-white px-5 py-4">
              <h2 className="text-lg font-bold text-slate-900">{shop.order ? "Your order" : `Your cart${count ? ` (${count})` : ""}`}</h2>
              <button type="button" aria-label="Close cart" onClick={() => setOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100"><Icon name="close" className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {!shop.cart?.items.length && !shop.order ? (
                <div className="py-16 text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-slate-100 text-slate-400"><Icon name="cart" className="h-6 w-6" /></span>
                  <p className="mt-3 font-semibold text-slate-900">Your cart is empty</p>
                  <button type="button" onClick={() => setOpen(false)} className="mt-3 text-sm font-semibold text-[var(--brand)] underline">Keep shopping</button>
                </div>
              ) : null}
              <CartPanel shop={shop} mpesaOff={info?.mpesa_enabled === false} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
