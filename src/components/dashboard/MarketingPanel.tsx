import { QrLink } from "@/components/dashboard/QrLink";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { describeApiError } from "@/lib/api";
import { couponService, type Coupon, type CouponInput } from "@/lib/api/services/coupons";

const blank = {
  code: "",
  type: "percent" as "percent" | "fixed",
  value: "",
  min_order: "",
  max_uses: "",
  starts_at: "",
  expires_at: "",
  active: true,
};
type Form = typeof blank;

const day = (v: string | null) => (v ? v.slice(0, 10) : "");
const isOn = (c: Coupon) => c.active === true || c.active === 1;
const money = (v: string | number) => `KSh ${Number(v).toLocaleString("en-KE")}`;

function stateOf(c: Coupon): string {
  const now = Date.now();
  if (!isOn(c)) return "Off";
  if (c.expires_at && new Date(c.expires_at).getTime() < now) return "Expired";
  if (c.starts_at && new Date(c.starts_at).getTime() > now) return "Scheduled";
  if (c.max_uses !== null && c.used_count >= c.max_uses) return "Used up";
  return "Active";
}

function toInput(f: Form): CouponInput {
  // The API needs a start date before it accepts an expiry date, so "no start" means "starts now".
  const startsNow = new Date().toISOString().slice(0, 19).replace("T", " ");
  return {
    code: f.code.trim().toUpperCase(),
    type: f.type,
    value: f.value,
    min_order: f.min_order === "" ? "0" : f.min_order,
    max_uses: f.max_uses === "" ? null : Number(f.max_uses),
    starts_at: f.starts_at ? `${f.starts_at} 00:00:00` : f.expires_at ? startsNow : null,
    expires_at: f.expires_at ? `${f.expires_at} 23:59:59` : null,
    active: f.active,
  };
}

export function MarketingPanel({ storeUrl }: { storeUrl: string }) {
  const { state, submit, isSubmitting } = useApiSubmit();
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<Form>(blank);
  const [editing, setEditing] = useState<number | string | null>(null);
  const [checkCode, setCheckCode] = useState("");
  const [checkSubtotal, setCheckSubtotal] = useState("");
  const [checkOk, setCheckOk] = useState("");
  const [checkErr, setCheckErr] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await couponService.list();
      setCoupons(r.data);
      setTotal(r.total ?? r.meta?.total ?? null);
      setError("");
    } catch (e) {
      setError(describeApiError(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const body = toInput(form);
    const saved = await submit(
      () => (editing === null ? couponService.create(body) : couponService.update(editing, body)),
      editing === null ? "Coupon created." : "Coupon updated.",
    );
    if (saved) {
      setForm(blank);
      setEditing(null);
      await load();
    }
  }

  function edit(c: Coupon) {
    setEditing(c.id);
    setForm({
      code: c.code,
      type: c.type,
      value: String(Number(c.value)),
      min_order: Number(c.min_order) > 0 ? String(Number(c.min_order)) : "",
      max_uses: c.max_uses === null ? "" : String(c.max_uses),
      starts_at: day(c.starts_at),
      expires_at: day(c.expires_at),
      active: isOn(c),
    });
  }

  async function toggle(c: Coupon) {
    if (await submit(() => couponService.update(c.id, { active: !isOn(c) }), "Coupon updated.")) await load();
  }

  async function remove(c: Coupon) {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    if (await submit(() => couponService.remove(c.id), "Coupon deleted.")) await load();
  }

  async function check(event: FormEvent) {
    event.preventDefault();
    setCheckOk("");
    setCheckErr("");
    try {
      const r = await couponService.check(checkCode.trim().toUpperCase(), checkSubtotal);
      setCheckOk(`Discount ${money(r.data.discount)}. New total ${money(r.data.total)}. Nothing was used.`);
    } catch (e) {
      setCheckErr(describeApiError(e));
    }
  }

  return (
    <div className="space-y-4">
      <section className="card">
        <h2>Coupons</h2>
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        {coupons === null && !error ? <p className="muted">Loading…</p> : null}
        {coupons?.map((c) => (
          <div key={c.id}>
          <p className="row" style={{ padding: "12px 0", borderTop: "1px solid #e5e7eb", alignItems: "center" }}>
            <span>
              <strong>{c.code}</strong> <span className="tag">{stateOf(c)}</span>
              <br />
              <span className="muted">
                {c.type === "percent" ? `${Number(c.value)}% off` : `${money(c.value)} off`}
                {" · min order "}{Number(c.min_order) > 0 ? money(c.min_order) : "none"}
                {" · used "}{c.used_count} / {c.max_uses ?? "unlimited"}
                {c.starts_at ? ` · from ${day(c.starts_at)}` : ""}
                {c.expires_at ? ` · until ${day(c.expires_at)}` : ""}
              </span>
            </span>
            <span className="row">
              <button type="button" disabled={isSubmitting} onClick={() => edit(c)}>Edit</button>
              <button type="button" disabled={isSubmitting} onClick={() => void toggle(c)}>
                {isOn(c) ? "Switch off" : "Switch on"}
              </button>
              <button type="button" disabled={isSubmitting} onClick={() => void remove(c)}>Delete</button>
            </span>
          </p>
          {storeUrl && isOn(c) ? <QrLink url={`${storeUrl}?coupon=${encodeURIComponent(c.code)}`} title={`Coupon ${c.code}`} file={c.code} /> : null}
          </div>
        ))}
        {coupons && coupons.length === 0 ? <p className="muted">No coupons yet. Create one below.</p> : null}
        {total !== null && coupons && total > coupons.length ? (
          <p className="muted">Showing the newest {coupons.length} of {total}.</p>
        ) : null}
      </section>

      {coupons !== null ? (
        <>
          <form onSubmit={save} className="card grid gap-3 sm:grid-cols-4">
            <h2 className="sm:col-span-4">{editing === null ? "Create a coupon" : "Edit coupon"}</h2>
            <Input aria-label="Code" placeholder="Code, e.g. SAVE10" required value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <select aria-label="Type" value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as Form["type"] })}>
              <option value="percent">Percent off</option>
              <option value="fixed">Fixed amount off</option>
            </select>
            <Input aria-label="Value" placeholder={form.type === "percent" ? "Percent (1 to 100)" : "Amount in KSh"}
              type="number" min="0" step="0.01" required value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })} />
            <Input aria-label="Minimum order" placeholder="Minimum order (optional)" type="number" min="0" step="0.01"
              value={form.min_order} onChange={(e) => setForm({ ...form, min_order: e.target.value })} />
            <Input aria-label="Maximum uses" placeholder="Maximum uses (optional)" type="number" min="1" step="1"
              value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} />
            <label className="muted">Starts
              <Input aria-label="Start date" type="date" value={form.starts_at}
                onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
            </label>
            <label className="muted">Expires
              <Input aria-label="Expiry date" type="date" value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
            </label>
            <label className="row" style={{ justifyContent: "flex-start", gap: 8 }}>
              <input type="checkbox" checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
            </label>
            <div className="row sm:col-span-4" style={{ justifyContent: "flex-start", gap: 12 }}>
              <Button type="submit" variant="gradient" disabled={isSubmitting}>
                {editing === null ? "Create coupon" : "Save changes"}
              </Button>
              {editing !== null ? (
                <button type="button" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>
              ) : null}
            </div>
            <div className="sm:col-span-4"><FormNotice state={state} /></div>
          </form>

          <form onSubmit={check} className="card grid gap-3 sm:grid-cols-4">
            <h2 className="sm:col-span-4">Try a coupon</h2>
            <Input aria-label="Coupon code" placeholder="Code" required value={checkCode}
              onChange={(e) => setCheckCode(e.target.value)} />
            <Input aria-label="Order subtotal" placeholder="Order subtotal (KSh)" type="number" min="0" step="0.01"
              required value={checkSubtotal} onChange={(e) => setCheckSubtotal(e.target.value)} />
            <Button type="submit" variant="gradient">Check</Button>
            <p className="muted sm:col-span-4">Shows the discount without using the coupon.</p>
            {checkOk ? <p role="status" className="sm:col-span-4">{checkOk}</p> : null}
            {checkErr ? <p role="alert" className="suspended sm:col-span-4">{checkErr}</p> : null}
          </form>
        </>
      ) : null}
    </div>
  );
}
