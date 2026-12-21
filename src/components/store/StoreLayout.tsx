import { useEffect, useState, type CSSProperties } from "react";

import type { StoreCategory, StoreInfo, StoreProduct } from "@/lib/api";
import { StoreVisit, openStatus } from "@/components/store/StoreProfile";

const PATHS: Record<string, string> = {
  search: "M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z",
  cart: "M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.3a2 2 0 0 0 2-1.5L20 8H6M10 21h.01M17 21h.01",
  order: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  close: "M6 6l12 12M18 6 6 18",
  chat: "M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  box: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
};

export function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof PATHS | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export const wrap: CSSProperties = { maxWidth: 1280, marginLeft: "auto", marginRight: "auto", width: "100%" };

const tints = ["bg-rose-100 text-rose-400", "bg-indigo-100 text-indigo-400", "bg-emerald-100 text-emerald-500", "bg-amber-100 text-amber-500", "bg-cyan-100 text-cyan-500"];

/** The shop's colour becomes CSS variables, so every button and badge follows it. */
export function brandVars(info: StoreInfo | null): CSSProperties {
  const c = info?.settings?.brand_colour;
  const hex = c && /^#[0-9a-f]{6}$/i.test(c) ? c : "#4338ca";
  const v = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  const ink = v(1) * 0.299 + v(3) * 0.587 + v(5) * 0.114 > 150 ? "#111827" : "#ffffff";
  return { "--brand": hex, "--brand-ink": ink } as CSSProperties;
}

const waLink = (info: StoreInfo | null) => {
  const raw = info?.settings?.whatsapp;
  return raw ? `https://wa.me/${raw.replace(/\D/g, "").replace(/^0/, "254")}` : null;
};

function OpenPill({ info, onDark = false }: { info: StoreInfo | null; onDark?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const s = now ? openStatus(info?.settings?.hours, now) : null;
  if (!s) return null;
  const tone = onDark ? "bg-white/15 text-inherit" : s.open ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700";
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      <span className={`h-2 w-2 rounded-full ${s.open ? "bg-emerald-400" : "bg-rose-400"}`} />{s.text}
    </span>
  );
}

function SearchBox({ value, onChange, className = "" }: { value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"><Icon name="search" className="h-4 w-4" /></span>
      <input type="search" aria-label="Search products" placeholder="Search products" value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-full border border-slate-200 bg-slate-100 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[var(--brand)] focus:bg-white focus:ring-2 focus:ring-[var(--brand)]/20" />
    </div>
  );
}

export function Topbar({ info, search, onSearch, count, hasOrder, onCart }: {
  info: StoreInfo | null; search: string; onSearch: (v: string) => void; count: number; hasOrder: boolean; onCart: () => void;
}) {
  const initial = (info?.name ?? "S").charAt(0).toUpperCase();
  return (
    <div role="banner" className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div style={wrap} className="flex items-center gap-3 px-4 py-3">
        <a href="#top" className="flex min-w-0 items-center gap-3">
          {info?.logo_url
            ? <img src={info.logo_url} alt="" className="h-10 w-10 shrink-0 rounded-xl border bg-white object-contain" />
            : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--brand)] text-lg font-bold text-[var(--brand-ink)]">{initial}</span>}
          <span className="flex min-w-0 flex-col gap-0.5">
            <strong className="truncate text-base leading-tight text-slate-900">{info?.name ?? "Online store"}</strong>
            <span className="hidden sm:block"><OpenPill info={info} /></span>
          </span>
        </a>
        <SearchBox value={search} onChange={onSearch} className="mx-auto hidden max-w-xl flex-1 md:block" />
        <button type="button" onClick={onCart} aria-label={`Open cart, ${count} items`}
          className="relative ml-auto flex items-center gap-2 rounded-full bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink)] shadow-sm transition hover:brightness-110 md:ml-0">
          <Icon name={hasOrder ? "order" : "cart"} className="h-4 w-4" />
          <span className="hidden sm:inline">{hasOrder ? "My order" : "Cart"}</span>
          {count > 0 && !hasOrder ? (
            <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{count}</span>
          ) : null}
        </button>
      </div>
      <div className="px-4 pb-3 md:hidden"><SearchBox value={search} onChange={onSearch} /></div>
    </div>
  );
}

export function Hero({ info }: { info: StoreInfo | null }) {
  const wa = waLink(info);
  const chip = "inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium";
  return (
    <section id="top" className="relative overflow-hidden text-[var(--brand-ink)]"
      style={{ background: "linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 60%, #000))" }}>
      <div aria-hidden="true" className="absolute -right-10 -top-24 h-64 w-64 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute -bottom-28 right-48 h-48 w-48 rounded-full bg-white/10" />
      <div style={wrap} className="relative flex flex-wrap items-end justify-between gap-5 px-4 py-7 sm:py-9">
        <div className="min-w-0 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest opacity-80">Welcome to</p>
          <h1 className="mt-0.5 text-3xl font-extrabold leading-tight sm:text-4xl">{info?.name ?? "Our store"}</h1>
          <p className="mt-2 line-clamp-2 text-sm opacity-90 sm:text-base">{info?.description || "Browse our products and pay securely with M-Pesa."}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="sm:hidden"><OpenPill info={info} onDark /></span>
            {info?.address ? <span className={chip}><Icon name="pin" className="h-3.5 w-3.5" />{info.address}</span> : null}
            {info?.phone ? <a href={`tel:${info.phone}`} className={chip}><Icon name="phone" className="h-3.5 w-3.5" />{info.phone}</a> : null}
            <span className={chip}><Icon name="shield" className="h-3.5 w-3.5" />Secure M-Pesa checkout</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href="#products" className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-lg transition hover:scale-[1.02]">Shop now</a>
          {wa ? (
            <a href={wa} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/50 px-5 py-2.5 text-sm font-semibold transition hover:bg-white/10">
              <Icon name="chat" className="h-4 w-4" />WhatsApp
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function CategoryRail({ cats, category, onPick, info }: {
  cats: StoreCategory[]; category: number | null; onPick: (id: number | null) => void; info: StoreInfo | null;
}) {
  const shown = cats.filter((c) => c.products_count > 0 || c.id === category);
  const wa = waLink(info);
  const row = (active: boolean) =>
    `flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
      active ? "bg-[var(--brand)] text-[var(--brand-ink)] shadow-sm" : "text-slate-700 hover:bg-slate-100"}`;
  const chip = (active: boolean) =>
    `flex-none rounded-full border px-4 py-2 text-sm font-medium transition ${
      active ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-ink)]" : "border-slate-200 bg-white text-slate-700"}`;
  if (shown.length === 0) return null;
  return (
    <div role="complementary" aria-label="Categories" className="lg:sticky lg:top-24 lg:self-start">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        <button type="button" aria-pressed={category === null} className={chip(category === null)} onClick={() => onPick(null)}>All</button>
        {shown.map((c) => (
          <button key={c.id} type="button" aria-pressed={category === c.id} className={chip(category === c.id)} onClick={() => onPick(c.id)}>
            {c.name} <span className="opacity-60">{c.products_count}</span>
          </button>
        ))}
      </div>
      <div className="hidden space-y-4 lg:block">
        <div role="navigation" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <p className="px-3.5 pb-1 pt-2 text-xs font-bold uppercase tracking-wider text-slate-400">Categories</p>
          <button type="button" aria-pressed={category === null} className={row(category === null)} onClick={() => onPick(null)}>
            <span>All products</span>
          </button>
          {shown.map((c) => (
            <button key={c.id} type="button" aria-pressed={category === c.id} className={row(category === c.id)} onClick={() => onPick(c.id)}>
              <span>{c.name}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${category === c.id ? "bg-white/25" : "bg-slate-100 text-slate-500"}`}>{c.products_count}</span>
            </button>
          ))}
        </div>
        {wa || info?.phone ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="font-semibold text-slate-900">Need help choosing?</p>
            <p className="mt-1 text-sm text-slate-500">Message us and we will help you order.</p>
            {wa ? <a href={wa} target="_blank" rel="noreferrer" className="mt-3 block rounded-xl bg-[#25D366] px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:brightness-95">WhatsApp us</a> : null}
            {info?.phone ? <a href={`tel:${info.phone}`} className="mt-2 block rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Call {info.phone}</a> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ProductCard({ p, price, n, busy, locked, onOpen, onAdd, onRemove }: {
  p: StoreProduct; price: string; n: number; busy: boolean; locked: boolean;
  onOpen: () => void; onAdd: (id: number, quantity?: number) => void; onRemove: (id: number) => void;
}) {
  const step = "grid h-9 w-9 place-items-center rounded-lg bg-white text-base font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40";
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <button type="button" onClick={onOpen} aria-label={`View ${p.name}`} className="relative block aspect-square w-full overflow-hidden bg-white">
        {p.image_url
          ? <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-contain p-4 transition duration-300 group-hover:scale-105" />
          : <span className={`grid h-full w-full place-items-center text-6xl font-bold ${tints[p.id % tints.length]}`}>{p.name.charAt(0).toUpperCase()}</span>}
        {!p.in_stock ? <span className="absolute left-3 top-3 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">Sold out</span> : null}
        <span className="absolute inset-x-0 bottom-0 translate-y-full bg-slate-900/70 py-1.5 text-center text-xs font-medium text-white transition group-hover:translate-y-0">Quick view</span>
      </button>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-slate-900">
          <button type="button" onClick={onOpen} className="text-left hover:underline">{p.name}</button>
        </h2>
        <p className="mt-auto text-lg font-extrabold text-slate-900">{price}</p>
        {n > 0 ? (
          <div className="flex items-center justify-between rounded-xl bg-slate-100 p-1">
            <button type="button" className={step} aria-label={`One less ${p.name}`} disabled={busy} onClick={() => (n > 1 ? onAdd(p.id, n - 1) : onRemove(p.id))}>−</button>
            <span className="text-sm font-semibold">{n} in cart</span>
            <button type="button" className={step} aria-label={`One more ${p.name}`} disabled={busy || !p.in_stock} onClick={() => onAdd(p.id, n + 1)}>+</button>
          </div>
        ) : (
          <button type="button" disabled={!p.in_stock || busy || locked} onClick={() => onAdd(p.id)}
            className="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink)] shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
            {p.in_stock ? "Add to cart" : "Out of stock"}
          </button>
        )}
      </div>
    </article>
  );
}

export function StoreFooter({ info }: { info: StoreInfo | null }) {
  return (
    <div role="contentinfo" className="mt-14 border-t border-slate-200 bg-white">
      <div style={wrap} className="px-4 py-8">
        <StoreVisit info={info} />
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><Icon name="shield" className="h-4 w-4" />Secure M-Pesa payments</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="box" className="h-4 w-4" />Real-time stock</span>
        </div>
        <p className="mt-4 text-center text-xs text-slate-400">© {new Date().getFullYear()} {info?.name ?? ""} · Powered by StoreHub</p>
      </div>
    </div>
  );
}
