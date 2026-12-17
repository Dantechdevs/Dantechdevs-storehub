import { useEffect, useMemo, useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "@/lib/api";
import { shopApi, type CartView, type CheckoutInput, type ShopOrder } from "@/lib/api/services/checkout";

interface Saved { token: string; order?: string }
const input = { padding: "8px 12px", borderRadius: 8, border: "1px solid #ccc", color: "#111", background: "#fff", width: "100%" };
const fields: [keyof CheckoutInput, string, boolean][] = [
  ["name", "Your name", true], ["phone", "M-Pesa phone, e.g. 0712345678", true], ["address_line", "Delivery address", true],
  ["town", "Town", false], ["county", "County", false], ["email", "Email (optional)", false],
  ["notes", "Delivery notes", false], ["coupon_code", "Coupon code", false],
];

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

export function CartPanel({ shop }: { shop: ReturnType<typeof useCart> }) {
  const { cart, order, busy, error } = shop;
  const [form, setForm] = useState<CheckoutInput>({ name: "", phone: "", address_line: "" });
  // A coupon QR code opens the store with ?coupon=CODE.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("coupon");
    if (code) setForm((f) => ({ ...f, coupon_code: code }));
  }, []);
  const alert = error ? <p role="alert" className="suspended">{error}</p> : null;

  if (order) {
    const paid = order.payment_status === "paid";
    const cancelled = order.status === "cancelled";
    const pending = order.payment?.status === "pending";
    return (
      <section id="cart" className="card">
        <h2>Order {order.order_number}</h2>
        <p>Total: <strong>{order.currency_code} {order.total}</strong></p>
        <p role="status">
          {paid ? "Payment received. Thank you for your order." : cancelled ? "This order was cancelled." :
            pending ? "Check your phone and enter your M-Pesa PIN." : order.payment?.result ?? "Not paid yet."}
        </p>
        {alert}
        {!paid && !cancelled && pending ? <button disabled={busy} onClick={() => void shop.verify()}>I have paid, check now</button> : null}
        {!paid && !cancelled && !pending ? (
          <form className="space-y-2" onSubmit={(e) => (e.preventDefault(), void shop.pay(form.phone))}>
            <input style={input} required aria-label="M-Pesa phone" placeholder="M-Pesa phone" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <button disabled={busy}>Send M-Pesa prompt again</button>
          </form>
        ) : null}
        {paid || cancelled ? <button onClick={shop.reset}>Start a new order</button> : null}
      </section>
    );
  }
  if (!cart || cart.items.length === 0) return alert;

  function submit(e: FormEvent) {
    e.preventDefault();
    void shop.checkout(form);
  }
  return (
    <section id="cart" className="card space-y-2">
      <h2>Your cart</h2>
      {cart.items.map((i) => (
        <div key={i.product_id} className="row">
          <span>{i.name}{i.in_stock ? "" : <span className="suspended"> (not enough stock)</span>}</span>
          <span className="row">
            <button aria-label={`One less ${i.name}`} disabled={busy || i.quantity <= 1} onClick={() => void shop.add(i.product_id, i.quantity - 1)}>−</button>
            {i.quantity}
            <button aria-label={`One more ${i.name}`} disabled={busy} onClick={() => void shop.add(i.product_id, i.quantity + 1)}>+</button>
            <strong>{cart.currency_code} {i.line_total}</strong>
            <button disabled={busy} onClick={() => void shop.remove(i.product_id)}>Remove</button>
          </span>
        </div>
      ))}
      <p>Subtotal: <strong>{cart.currency_code} {cart.subtotal}</strong></p>
      <form className="space-y-2" onSubmit={submit}>
        {fields.map(([name, label, required]) => (
          <input key={name} style={input} aria-label={label} placeholder={label} required={required}
            type={name === "email" ? "email" : "text"} value={form[name] ?? ""}
            onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
        ))}
        {alert}
        <button disabled={busy || cart.items.some((i) => !i.in_stock)}>{busy ? "Please wait…" : "Pay with M-Pesa"}</button>
      </form>
    </section>
  );
}
