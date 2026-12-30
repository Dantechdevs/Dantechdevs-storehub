import { useCallback, useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/client";
import { describeApiError } from "@/lib/api";
import { restaurantService, type KitchenOrder, type KitchenStatus, type RestaurantTable, type TableOrder } from "@/lib/api/services/restaurant";

const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
const LABEL: Record<KitchenStatus, string> = { new: "New", preparing: "Preparing", ready: "Ready", served: "Served" };
const NEXT = { new: "preparing", preparing: "ready", ready: "served" } as const;
const NEXT_LABEL = { new: "Start preparing", preparing: "Mark ready", ready: "Mark served" } as const;

/** Loads a list now and every 15 seconds, so a screen left open in the kitchen stays current. */
export function useLive<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(() => load().then((d) => (setData(d), setError("")), (e) => setError(describeApiError(e))), [load]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 15000);
    return () => clearInterval(timer);
  }, [refresh]);
  return { data, error, refresh };
}

export function Kitchen({ canWork }: { canWork: boolean }) {
  const { data, error: loadError, refresh } = useLive(restaurantService.kitchen);
  const [problem, setProblem] = useState("");
  const error = problem || loadError;
  const [busy, setBusy] = useState(false);

  async function advance(o: KitchenOrder) {
    const to = NEXT[o.kitchen_status as keyof typeof NEXT];
    setBusy(true);
    setProblem("");
    try {
      await restaurantService.advance(o.id, to);
    } catch (e) {
      setProblem(describeApiError(e));
    } finally {
      setBusy(false);
      void refresh();
    }
  }

  return (
    <div className="space-y-4">
      <div className="row"><h2>Kitchen</h2><span className="muted">Updates every 15 seconds</span></div>
      {error ? <p role="alert" className="suspended">{error}</p> : null}
      {!data && !error ? <p className="muted">Loading…</p> : null}
      {data && data.length === 0 ? <p className="card muted">No orders waiting. New table orders appear here.</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data?.map((o) => (
          <article key={o.id} className="card space-y-2">
            <p className="row"><strong>{o.table ?? "No table"}</strong><span className="tag">{LABEL[o.kitchen_status ?? "new"]}</span></p>
            <p className="muted">{o.order_number} · {new Date(o.created_at).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}</p>
            <ul>{o.items.map((i) => <li key={i.name}>{i.quantity} × {i.name}</li>)}</ul>
            {o.kitchen_note ? <p className="suspended">Note: {o.kitchen_note}</p> : null}
            {canWork && o.kitchen_status && o.kitchen_status !== "served" ? (
              <Button disabled={busy} onClick={() => void advance(o)}>{NEXT_LABEL[o.kitchen_status as keyof typeof NEXT_LABEL]}</Button>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}

export function Tables({ canManage, canSell, onChange }: { canManage: boolean; canSell: boolean; onChange: () => void }) {
  const { data, error: loadError, refresh } = useLive(restaurantService.tables);
  const [problem, setProblem] = useState("");
  const error = problem || loadError;
  const [form, setForm] = useState({ name: "", seats: "4" });
  const [busy, setBusy] = useState(false);
  const [phones, setPhones] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState("");

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      await work();
      return true;
    } catch (e) {
      setProblem(describeApiError(e));
      return false;
    } finally {
      setBusy(false);
      void refresh();
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    if (await run(() => restaurantService.addTable({ name: form.name.trim(), seats: Number(form.seats) }))) setForm({ name: "", seats: "4" });
  }

  /** Takes cash for everything unpaid on the table and closes its orders, which frees the table. */
  async function closeWithCash(t: RestaurantTable) {
    if (!window.confirm(`Take ${ksh(t.amount_due)} cash and close ${t.name}?`)) return;
    await run(async () => {
      for (const o of t.orders) {
        if (o.payment_status === "unpaid") await api.post(`orders/${o.id}/pay-cash`);
        await api.post(`orders/${o.id}/complete`);
      }
      onChange();
    });
  }

  const validPhone = (p = "") => /^(\+?254|0)[17][0-9]{8}$/.test(p.replace(/[\s-]/g, ""));

  async function sendPrompt(t: RestaurantTable, o: TableOrder) {
    await run(async () => {
      await restaurantService.payMpesa(o.id, (phones[t.id] ?? "").replace(/[\s-]/g, ""));
      setNotice(`M-Pesa prompt sent for ${o.order_number}. Ask the customer to enter their PIN, then tap Check M-Pesa payment.`);
    });
  }

  async function checkPayment(o: TableOrder) {
    await run(async () => {
      const r = (await restaurantService.verifyPayment(o.pending_payment_id as number)).data;
      if (r.status === "success") setNotice(`${o.order_number} is paid.`);
      else if (r.status === "failed") setProblem(`The M-Pesa payment failed${r.result ? `: ${r.result}` : ""}. You can send the prompt again.`);
      else setNotice("No confirmation from M-Pesa yet. Wait a few seconds and check again.");
    });
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="suspended">{error}</p> : null}
      {notice ? <p role="status" className="card">{notice}</p> : null}
      {canManage ? (
        <form className="card flex flex-wrap items-end gap-3" onSubmit={(e) => void add(e)}>
          <label className="grid gap-1">Table name<Input required maxLength={40} placeholder="e.g. T1 or Patio 2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="grid gap-1">Seats<Input required type="number" min={1} max={100} className="w-24" value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} /></label>
          <Button type="submit" disabled={busy}>Add table</Button>
        </form>
      ) : null}
      {!data && !error ? <p className="muted">Loading…</p> : null}
      {data && data.length === 0 ? <p className="card muted">{canManage ? "No tables yet. Add your first table above." : "No tables yet. Ask the owner to add them."}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data?.map((t) => (
          <article key={t.id} className="card space-y-2">
            <p className="row"><strong>{t.name}</strong><span className={t.occupied ? "suspended" : "active"}>{t.occupied ? "Occupied" : "Free"}</span></p>
            <p className="muted">{t.seats} seats</p>
            {t.orders.map((o) => (
              <div key={o.id} className="border-t pt-2">
                <p className="row"><span>{o.order_number}</span><span className="tag">{o.kitchen_status ? LABEL[o.kitchen_status] : "—"}</span></p>
                <ul className="muted">{o.items.map((i) => <li key={i.name}>{i.quantity} × {i.name}</li>)}</ul>
                <p className="row"><span>{ksh(o.total)}</span><span className={o.payment_status === "paid" ? "active" : "suspended"}>{o.payment_status}</span></p>
                {canSell && o.payment_status === "unpaid" ? (
                  o.pending_payment_id ? (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => void checkPayment(o)}>Check M-Pesa payment</Button>
                  ) : (
                    <Button variant="outline" size="sm" disabled={busy || !validPhone(phones[t.id])} onClick={() => void sendPrompt(t, o)}>Send M-Pesa prompt</Button>
                  )
                ) : null}
              </div>
            ))}
            {canSell && t.orders.some((o) => o.payment_status === "unpaid" && !o.pending_payment_id) ? (
              <Input type="tel" aria-label={`Customer phone for ${t.name}`} placeholder="Customer M-Pesa phone, e.g. 0712345678" value={phones[t.id] ?? ""} onChange={(e) => setPhones({ ...phones, [t.id]: e.target.value })} />
            ) : null}
            {t.occupied && canSell ? <Button disabled={busy || t.orders.some((o) => o.pending_payment_id)} onClick={() => void closeWithCash(t)}>{Number(t.amount_due) > 0 ? `Pay ${ksh(t.amount_due)} cash and close` : "Close table"}</Button> : null}
            {canManage && !t.occupied ? (
              <Button variant="outline" size="sm" disabled={busy} onClick={() => window.confirm(`Delete ${t.name}?`) && void run(() => restaurantService.removeTable(t.id))}>Delete table</Button>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
