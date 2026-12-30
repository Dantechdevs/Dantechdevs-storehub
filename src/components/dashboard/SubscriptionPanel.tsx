import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { api, describeApiError, getBusinessRole } from "@/lib/api";
import { isSuccessfulPayment, openInvoice, openReceipt } from "@/lib/billing-documents";
import type { SubscriptionPlan } from "@/lib/api";
import {
  subscriptionService,
  type SubInvoice,
  type SubPayment,
  type SubscriptionInfo,
} from "@/lib/api/services/subscriptions";

const day = (v?: string | null) =>
  v ? new Date(`${v.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const money = (v: string | number, cur = "KES") => `${cur === "KES" ? "KSh" : cur} ${Number(v).toLocaleString("en-KE")}`;
const isPaid = (i: SubInvoice) => Boolean(i.paid_at) || i.status === "paid";
const daysUntil = (v: string) => Math.ceil((new Date(`${v.slice(0, 10)}T00:00:00`).getTime() - Date.now()) / 86_400_000);

const tones = {
  good: "bg-emerald-100 text-emerald-800",
  warn: "bg-amber-100 text-amber-800",
  bad: "bg-red-100 text-red-800",
  plain: "bg-slate-100 text-slate-700",
};

function Badge({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="muted text-sm">{text}</p>
    </div>
  );
}

export function SubscriptionPanel() {
  const { state, submit, isSubmitting } = useApiSubmit();
  const role = getBusinessRole();
  const isOwner = role === null || role === "owner";

  const [sub, setSub] = useState<SubscriptionInfo | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [restricted, setRestricted] = useState(false);
  const [invoices, setInvoices] = useState<SubInvoice[] | null>(null);
  const [payments, setPayments] = useState<SubPayment[]>([]);
  const [error, setError] = useState("");
  const [payingId, setPayingId] = useState<number | string | null>(null);
  const [phone, setPhone] = useState("");
  const [checkMsg, setCheckMsg] = useState("");
  const [checkErr, setCheckErr] = useState("");
  const [businessName, setBusinessName] = useState<string>();

  // Only used to fill "Billed to" on documents; they still work without it.
  useEffect(() => {
    api
      .get<{ data?: { name?: string }; name?: string }>("settings")
      .then((r) => setBusinessName(r.data?.name ?? r.name))
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    const [cur, inv, pay] = await Promise.allSettled([
      subscriptionService.current(),
      subscriptionService.invoices(),
      subscriptionService.payments(),
    ]);
    const problems: string[] = [];
    if (cur.status === "fulfilled") {
      setSub(cur.value.data.subscription);
      setPlans(cur.value.data.plans);
      setRestricted(cur.value.data.restricted);
    } else problems.push(describeApiError(cur.reason));
    if (inv.status === "fulfilled") setInvoices(inv.value.data);
    else problems.push(describeApiError(inv.reason));
    if (pay.status === "fulfilled") setPayments(pay.value.data);
    else problems.push(describeApiError(pay.reason));
    setError(problems[0] ?? "");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function sendPrompt(event: FormEvent) {
    event.preventDefault();
    if (payingId === null) return;
    const sent = await submit(
      () => subscriptionService.pay(payingId, phone.trim()),
      "Check your phone and enter your M-Pesa PIN. Then press Check payment below.",
    );
    if (sent) {
      setPayingId(null);
      setPhone("");
      await load();
    }
  }

  async function checkPayment(p: SubPayment) {
    setCheckMsg("");
    setCheckErr("");
    try {
      const r = await subscriptionService.verify(p.id);
      setCheckMsg(`Checked with M-Pesa. Payment status: ${r.data.status}.`);
      await load();
    } catch (e) {
      setCheckErr(describeApiError(e));
    }
  }

  async function changePlan(code: SubscriptionPlan["code"], name: string) {
    if (!window.confirm(`Switch to ${name} from your next billing period?`)) return;
    if (await submit(() => subscriptionService.changePlan(code), `Plan change saved. ${name} starts next billing period.`)) {
      await load();
    }
  }

  const nextPlan = plans.find((p) => String(p.id) === String(sub?.next_plan_id ?? ""));
  const invoiceNumber = (id?: number | string | null) =>
    invoices?.find((i) => String(i.id) === String(id))?.number ?? (id ? `#${id}` : "");
  const paying = invoices?.find((i) => String(i.id) === String(payingId));

  const startsIn = sub ? daysUntil(sub.period_start) : 0;

  return (
    <div className="space-y-5">
      {error ? <p role="alert" className="suspended">{error}</p> : null}

      <section className="rounded-2xl bg-gradient-to-br from-[#0f1b4c] to-violet-600 p-6 text-white shadow-lg">
        {sub ? (
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-sm text-white/70">Your plan</p>
              <h2 className="text-3xl font-bold text-white">{sub.plan.name}</h2>
              <p className="mt-1">
                <span className="text-xl font-semibold">{money(sub.plan.price, sub.plan.currency_code)}</span>
                <span className="text-white/70"> per period</span>
              </p>
            </div>
            <div className="sm:text-right">
              <Badge tone={restricted ? "bad" : "good"}>{restricted ? "Overdue" : "In good standing"}</Badge>
              <p className="mt-3 text-sm text-white/70">{startsIn > 0 ? "First billing period" : "Current period"}</p>
              <p className="font-semibold">{day(sub.period_start)} to {day(sub.period_end)}</p>
              {startsIn > 0 ? (
                <p className="text-sm text-white/80">Starts in {startsIn} {startsIn === 1 ? "day" : "days"}</p>
              ) : null}
            </div>
          </div>
        ) : <p>{error ? "Plan details are not available." : "Loading…"}</p>}
        {nextPlan ? <p className="mt-4 rounded-lg bg-white/15 px-3 py-2 text-sm">Next period you move to {nextPlan.name}.</p> : null}
      </section>

      {restricted ? (
        <p role="alert" className="suspended">
          Your account is overdue and is read-only. Pay the overdue invoice below to restore it. No data is removed.
        </p>
      ) : null}
      <FormNotice state={state} />

      {plans.length > 0 ? (
        <section className="card">
          <h2>Plans</h2>
          <p className="muted text-sm">A change takes effect from your next billing period.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {plans.map((p) => {
              const current = Boolean(sub) && String(sub?.plan.id) === String(p.id);
              const queued = String(sub?.next_plan_id ?? "") === String(p.id);
              return (
                <div key={p.id} className={`flex flex-col rounded-xl border-2 p-5 ${current ? "border-violet-600 bg-violet-50" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{p.name}</h3>
                    {current ? <Badge tone="good">Current</Badge> : queued ? <Badge tone="warn">Next</Badge> : null}
                  </div>
                  <p className="my-4">
                    <span className="text-2xl font-bold">{money(p.price, p.currency_code)}</span>
                    <span className="muted text-sm"> / period</span>
                  </p>
                  <ul className="mb-4 space-y-1 text-sm">
                    {(p.features ?? []).map((f) => <li key={f}>✓ {f}</li>)}
                    {p.ai_monthly_limit !== undefined ? <li>✓ {p.ai_monthly_limit} AI requests a month</li> : null}
                  </ul>
                  {current ? (
                    <Button type="button" variant="outline" className="mt-auto" disabled>Your plan</Button>
                  ) : isOwner ? (
                    <Button type="button" variant="gradient" className="mt-auto" disabled={isSubmitting || queued}
                      onClick={() => void changePlan(p.code, p.name)}>
                      {queued ? "Starts next period" : `Switch to ${p.name}`}
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
          {!isOwner ? <p className="muted mt-3">Only the owner can change the plan.</p> : null}
        </section>
      ) : null}

      <section className="card">
        <h2 className="mb-3">Invoices</h2>
        {invoices === null && !error ? <p className="muted">Loading…</p> : null}
        {invoices && invoices.length === 0 ? (
          <Empty title="No invoices yet" text="An invoice appears here when a billing period is charged." />
        ) : null}
        <ul className="divide-y divide-slate-200">
          {invoices?.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold">{i.number}</p>
                <p className="muted text-sm">
                  {i.paid_at ? `Paid ${day(i.paid_at)}` : i.due_at ? `Due ${day(i.due_at)}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{money(i.amount, i.currency_code)}</span>
                <Badge tone={isPaid(i) ? "good" : "warn"}>{isPaid(i) ? "Paid" : "Unpaid"}</Badge>
                <Button type="button" variant="outline" onClick={() => openInvoice(i, { ...(businessName ? { businessName } : {}) })}>
                  View invoice
                </Button>
                {!isPaid(i) && isOwner && i.currency_code === "KES" ? (
                  <Button type="button" variant="gradient" disabled={isSubmitting} onClick={() => setPayingId(i.id)}>
                    Pay with M-Pesa
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {!isOwner ? <p className="muted mt-3">Only the owner can pay invoices.</p> : null}

        {paying ? (
          <form onSubmit={sendPrompt} className="mt-4 rounded-xl border-2 border-violet-200 bg-violet-50 p-4">
            <h3 className="font-semibold">Pay {paying.number}: {money(paying.amount, paying.currency_code)}</h3>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <Input aria-label="M-Pesa phone number" type="tel" placeholder="Safaricom number, e.g. 0712345678" required
                value={phone} onChange={(e) => setPhone(e.target.value)} className="bg-white" />
              <Button type="submit" variant="gradient" disabled={isSubmitting}>Send M-Pesa prompt</Button>
              <Button type="button" variant="outline" onClick={() => setPayingId(null)}>Cancel</Button>
            </div>
          </form>
        ) : null}
      </section>

      <section className="card">
        <h2 className="mb-3">Payments</h2>
        {payments.length === 0 ? <Empty title="No payment attempts yet" text="M-Pesa payments you start will be listed here." /> : null}
        <ul className="divide-y divide-slate-200">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold">{invoiceNumber(p.invoice_id)}</p>
                <p className="muted text-sm">{day(p.created_at)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{money(p.amount)}</span>
                <Badge tone={p.status === "pending" ? "warn" : isSuccessfulPayment(p) ? "good" : "plain"}>
                  {p.status === "pending" ? "Waiting for payment" : p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                </Badge>
                {isSuccessfulPayment(p) ? (
                  <Button type="button" variant="outline"
                    onClick={() => openReceipt(p, invoices?.find((i) => String(i.id) === String(p.invoice_id)), { ...(businessName ? { businessName } : {}) })}>
                    View receipt
                  </Button>
                ) : null}
                {p.status === "pending" ? (
                  <Button type="button" variant="outline" onClick={() => void checkPayment(p)}>Check payment</Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {checkMsg ? <p role="status">{checkMsg}</p> : null}
        {checkErr ? <p role="alert" className="suspended">{checkErr}</p> : null}
      </section>
    </div>
  );
}
