import { useEffect, useState } from "react";

import type { StoreInfo, StoreProduct } from "@/lib/api";

const tints = ["bg-rose-100 text-rose-400", "bg-indigo-100 text-indigo-400", "bg-emerald-100 text-emerald-500", "bg-amber-100 text-amber-500", "bg-cyan-100 text-cyan-500"];

/** Floating "Chat to order" button. Only shows when the owner set a WhatsApp number. */
export function WhatsAppButton({ info, product, lift }: { info: StoreInfo | null; product: string | null; lift: boolean }) {
  const raw = info?.settings?.whatsapp;
  if (!raw) return null;
  const number = raw.replace(/\D/g, "").replace(/^0/, "254");
  const text = product
    ? `Hi ${info?.name ?? ""}, I'm interested in "${product}".`
    : `Hi ${info?.name ?? ""}, I'd like to order from your online store.`;
  return (
    <a href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"
      aria-label="Chat to order on WhatsApp"
      className={`fixed right-4 z-30 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:brightness-95 ${lift ? "bottom-20 md:bottom-4" : "bottom-4"}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z" />
      </svg>
      <span className="hidden sm:inline">Chat to order</span>
    </a>
  );
}

/** Sticky bar on phones, so shoppers never scroll back up to find the cart. */
export function MobileCartBar({ count, subtotal, currency, hidden, onOpen }: {
  count: number; subtotal: string | null; currency: string; hidden: boolean; onOpen: () => void;
}) {
  if (count === 0) return null;
  return (
    <>
      <div className="h-20 md:hidden" aria-hidden="true" />
      {hidden ? null : (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 md:hidden">
          <button type="button" onClick={onOpen}
            className="flex w-full items-center justify-between rounded-2xl bg-[var(--brand,#4338ca)] px-5 py-3.5 text-sm font-semibold text-[var(--brand-ink,#fff)] shadow-xl">
            <span>🛒 {count} {count === 1 ? "item" : "items"}</span>
            <span>{subtotal ? `${currency} ${Number(subtotal).toLocaleString("en-KE")} · ` : ""}View cart →</span>
          </button>
        </div>
      )}
    </>
  );
}

/** Bigger photo and the full description for one product. */
export function ProductModal({ p: product, money, inCart, busy, locked, onAdd, onRemove, onViewCart, onClose }: {
  p: StoreProduct; money: (v: string) => string; inCart: (id: number) => number; busy: boolean; locked: boolean;
  onAdd: (id: number, quantity?: number) => void; onRemove: (id: number) => void;
  onViewCart: () => void; onClose: () => void;
}) {
  const variants = product.variants ?? [];
  const [chosen, setChosen] = useState(() => (variants.find((v) => v.in_stock) ?? variants[0])?.id);
  const variant = variants.find((v) => v.id === chosen);
  // The chosen size and colour is what goes in the cart, with its own price, stock and photo.
  const p = variant ? { ...product, ...variant, image_url: variant.image_url ?? product.image_url } : product;
  const price = money(p.price);
  const n = inCart(p.id);
  const sizes = [...new Set(variants.map((v) => v.size).filter((v): v is string => !!v))];
  const colours = [...new Set(variants.map((v) => v.colour).filter((v): v is string => !!v))];
  const pickRow = (label: string, key: "size" | "colour", other: "size" | "colour", values: string[]) => values.length ? (
    <div>
      <p className="mb-1 text-sm font-semibold text-slate-900">{label}</p>
      <div className="flex flex-wrap gap-2">
        {values.map((value) => {
          // Keep the other choice if that combination exists, else take any with this value.
          const match = variants.find((v) => v[key] === value && v[other] === variant?.[other]) ?? variants.find((v) => v[key] === value)!;
          return (
            <button key={value} type="button" aria-pressed={variant?.[key] === value} onClick={() => setChosen(match.id)}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${variant?.[key] === value ? "border-[var(--brand,#4338ca)] bg-[var(--brand,#4338ca)] text-[var(--brand-ink,#fff)]" : "border-slate-300 bg-white text-slate-700"} ${match.in_stock ? "" : "line-through opacity-50"}`}>
              {value}
            </button>
          );
        })}
      </div>
    </div>
  ) : null;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const step = "grid h-10 w-10 place-items-center rounded-xl border border-slate-300 bg-white text-lg font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40";
  return (
    <div role="dialog" aria-modal="true" aria-label={p.name} onClick={onClose}
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/60 sm:items-center sm:p-4">
      <div onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className={`relative grid h-72 place-items-center text-8xl font-bold ${p.image_url ? "bg-white" : tints[p.id % tints.length]}`}>
          {p.image_url
            ? <img src={p.image_url} alt={p.name} className="absolute inset-0 h-full w-full object-contain p-4" />
            : p.name.charAt(0).toUpperCase()}
          <button type="button" onClick={onClose} aria-label="Close"
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-slate-900/70 text-lg text-white">✕</button>
        </div>
        <div className="space-y-3 p-5">
          <h2 className="text-xl font-bold leading-snug text-slate-900">{p.name}</h2>
          <p className="flex items-center gap-3">
            <span className="text-2xl font-bold text-slate-900">{price}</span>
            {p.compare_at_price ? (
              <>
                <s className="text-sm text-slate-400">{Number(p.compare_at_price).toLocaleString("en-KE")}</s>
                <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
                  -{Math.max(1, Math.round((1 - Number(p.price) / Number(p.compare_at_price)) * 100))}%
                </span>
              </>
            ) : null}
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.in_stock ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
              {p.in_stock ? "In stock" : "Sold out"}
            </span>
          </p>
          {pickRow("Size", "size", "colour", sizes)}
          {pickRow("Colour", "colour", "size", colours)}
          {p.description ? <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{p.description}</p> : null}
          <div className="flex items-center gap-3 pt-2">
            {n > 0 ? (
              <>
                <button type="button" className={step} aria-label="One less" disabled={busy} onClick={() => (n > 1 ? onAdd(p.id, n - 1) : onRemove(p.id))}>−</button>
                <span className="min-w-[4.5rem] text-center font-semibold">{n} in cart</span>
                <button type="button" className={step} aria-label="One more" disabled={busy || !p.in_stock} onClick={() => onAdd(p.id, n + 1)}>+</button>
                <button type="button" onClick={onViewCart}
                  className="ml-auto rounded-xl bg-[var(--brand,#4338ca)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink,#fff)] transition hover:brightness-110">View cart</button>
              </>
            ) : (
              <button type="button" disabled={!p.in_stock || product.prescription_only || busy || locked} onClick={() => onAdd(p.id)}
                className="w-full rounded-xl bg-[var(--brand,#4338ca)] px-4 py-3 text-sm font-semibold text-[var(--brand-ink,#fff)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
                {product.prescription_only ? "Prescription needed, buy at the pharmacy" : p.in_stock ? "Add to cart" : "Out of stock"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
