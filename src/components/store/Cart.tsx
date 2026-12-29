import { useEffect, useMemo, useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "@/lib/api";
import { shopApi, type CartView, type CheckoutInput, type ShopOrder } from "@/lib/api/services/checkout";

interface Saved { token: string; order?: string }

export function useCart(slug: string) {
  const api = useMemo(() => shopApi(slug), [slug]);
  const key = `storehub-cart-${slug}`;
  const [saved, setSaved] = useState<Saved | null>(null);
  const [cart, setCart] = useState<CartView | null>(null);
  const [order, setOrder] = useState<ShopOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function remember(next: Saved | null) {
    setSaved(next);
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch { /* storage blocked: the cart lasts until the page closes */ }
  }
  function reset() {
    remember(null);
    setCart(null);
    setOrder(null);
  }
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404 && e.message === "Cart not found.") reset();
      setError(e instanceof ApiError ? (Object.values(e.fieldErrors)[0]?.[0] ?? e.message) : describeApiError(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let found: Saved | null = null;
    try {
      found = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null;
    } catch { /* ignore unreadable storage */ }
    if (!found) return;
    const { token, order: no } = found;
    setSaved(found);
    void run(async () => {
      if (no) return setOrder(await api.order(token, no));
      const view = await api.cart(token);
      if (view.status === "open") setCart(view);
      else reset();
    });
  }, [slug]);

  // While M-Pesa is waiting for the PIN, look for the result every 5 seconds.
  const waiting = order?.status !== "cancelled" && order?.payment?.status === "pending";
  useEffect(() => {
    if (!waiting || !saved?.order) return;
    const { token, order: no } = saved;
    const timer = setInterval(() => void api.order(token, no!).then(setOrder).catch(() => {}), 5000);
    return () => clearInterval(timer);
  }, [waiting, saved, api]);

  return {
    cart, order, busy, error, reset,
    add: (id: number, quantity?: number) =>
      run(async () => {
        const token = saved?.token ?? (await api.create());
        if (!saved) remember({ token });
        const now = cart?.items.find((i) => i.product_id === id)?.quantity ?? 0;
        setCart(await api.setItem(token, id, Math.min(100, quantity ?? now + 1)));
      }),
    remove: (id: number) => run(async () => setCart(await api.remove(saved!.token, id))),
    checkout: (body: CheckoutInput) =>
      run(async () => {
        const result = await api.checkout(saved!.token, body);
        remember({ token: saved!.token, order: result.order.order_number });
        setOrder(result.order);
        setCart(null);
        if (result.payment_error) setError(result.payment_error);
      }),
    pay: (phone: string) => run(async () => setOrder(await api.pay(saved!.token, saved!.order!, phone))),
    verify: () => run(async () => setOrder(await api.verify(saved!.token, saved!.order!))),
  };
}

const field = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30";
const step = "grid h-8 w-8 place-items-center rounded-lg border border-slate-300 bg-white text-base font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40";
const pay = "w-full rounded-xl bg-emerald-600 px-4 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50";
const ghost = "w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50";

export function CartPanel({ shop, mpesaOff = false }: { shop: ReturnType<typeof useCart>; mpesaOff?: boolean }) {
  const { cart, order, busy, error } = shop;
  const [form, setForm] = useState<CheckoutInput>({ name: "", phone: "", address_line: "" });
  // A coupon QR code opens the store with ?coupon=CODE.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("coupon");
    if (code) setForm((f) => ({ ...f, coupon_code: code }));
  }, []);
  const alert = error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null;

  if (order) {
    const paid = order.payment_status === "paid";
    const cancelled = order.status === "cancelled";
    const pending = order.payment?.status === "pending";
    const tone = paid ? "border-emerald-200 bg-emerald-50 text-emerald-800" : cancelled ? "border-slate-200 bg-slate-100 text-slate-700"
      : pending ? "border-amber-200 bg-amber-50 text-amber-900" : "border-red-200 bg-red-50 text-red-800";
    return (
      <section id="cart" className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order number</p>
          <h2 className="text-xl font-bold text-slate-900">{order.order_number}</h2>
          <p className="text-sm text-slate-600">Total: <strong className="text-slate-900">{order.currency_code} {order.total}</strong></p>
          <p className="text-xs text-slate-500">Keep this number. You can reopen this page on this phone to see your order.</p>
        </div>
        <p role="status" className={`rounded-xl border p-4 text-sm font-medium ${tone}`}>
          {paid ? "✓ Payment received. Thank you for your order!" : cancelled ? "This order was cancelled." :
            pending ? "📱 Check your phone and enter your M-Pesa PIN. We update this page automatically." : order.payment?.result ?? "Not paid yet."}
        </p>
        {alert}
        {!paid && !cancelled && pending ? <button className={ghost} disabled={busy} onClick={() => void shop.verify()}>{busy ? "Checking…" : "I have paid, check now"}</button> : null}
        {!paid && !cancelled && !pending ? (
          <form className="space-y-2" onSubmit={(e) => (e.preventDefault(), void shop.pay(form.phone))}>
            <label className="block text-sm font-medium text-slate-700">M-Pesa phone number
              <input className={field} required inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <button className={pay} disabled={busy}>{busy ? "Please wait…" : "Send M-Pesa prompt again"}</button>
          </form>
        ) : null}
        {paid || cancelled || !pending ? <button className={ghost} onClick={shop.reset}>Start a new order</button> : null}
      </section>
    );
  }
  if (!cart || cart.items.length === 0) return alert;

  function submit(e: FormEvent) {
    e.preventDefault();
    void shop.checkout(form);
  }
  const text = (name: keyof CheckoutInput, label: string, o: { required?: boolean; type?: string; auto?: string; mode?: "tel"; hint?: string; wide?: boolean } = {}) => (
    <label key={name} className={`block text-sm font-medium text-slate-700 ${o.wide ? "col-span-2" : ""}`}>
      {label}{o.required ? <span className="text-red-500"> *</span> : null}
      <input className={field} required={o.required} type={o.type ?? "text"} autoComplete={o.auto} inputMode={o.mode}
        placeholder={o.hint} value={form[name] ?? ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
    </label>
  );
  return (
    <section id="cart" className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
      <ul className="divide-y">
        {cart.items.map((i) => (
          <li key={i.product_id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-900">{i.name}</p>
              {i.in_stock ? null : <p className="text-xs font-medium text-red-600">Not enough stock. Lower the quantity.</p>}
              <button className="text-xs text-slate-500 underline" disabled={busy} onClick={() => void shop.remove(i.product_id)}>Remove</button>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button className={step} aria-label={`One less ${i.name}`} disabled={busy || i.quantity <= 1} onClick={() => void shop.add(i.product_id, i.quantity - 1)}>−</button>
              <span className="w-6 text-center text-sm font-semibold">{i.quantity}</span>
              <button className={step} aria-label={`One more ${i.name}`} disabled={busy} onClick={() => void shop.add(i.product_id, i.quantity + 1)}>+</button>
              <strong className="w-24 text-right text-sm text-slate-900">{cart.currency_code} {i.line_total}</strong>
            </div>
          </li>
        ))}
      </ul>
      <p className="flex items-center justify-between border-t pt-3 text-base">
        <span className="text-slate-600">Subtotal</span><strong className="text-slate-900">{cart.currency_code} {cart.subtotal}</strong>
      </p>
      {mpesaOff ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900">
          This shop is not taking online payments yet. Please contact the shop to order.
        </p>
      ) : (
      <form className="space-y-3" onSubmit={submit}>
        <h3 className="font-semibold text-slate-900">Delivery and payment</h3>
        <div className="grid grid-cols-2 gap-3">
          {text("name", "Your name", { required: true, auto: "name", wide: true })}
          {text("phone", "M-Pesa phone", { required: true, auto: "tel", mode: "tel", hint: "0712 345 678", wide: true })}
          {text("address_line", "Delivery address", { required: true, auto: "street-address", wide: true })}
          {text("town", "Town", { auto: "address-level2" })}
          {text("county", "County", { auto: "address-level1" })}
          {text("email", "Email (optional)", { type: "email", auto: "email", wide: true })}
          {text("notes", "Delivery notes (optional)", { wide: true })}
          {text("coupon_code", "Coupon code (optional)", { wide: true })}
        </div>
        {alert}
        <button className={pay} disabled={busy || cart.items.some((i) => !i.in_stock)}>
          {busy ? "Please wait…" : `Pay ${cart.currency_code} ${cart.subtotal} with M-Pesa`}
        </button>
        <p className="text-center text-xs text-slate-500">You will get an M-Pesa prompt on your phone. Enter your PIN to pay.</p>
      </form>
      )}
    </section>
  );
}
