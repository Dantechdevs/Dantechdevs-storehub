/** Printable invoice and receipt templates. Opened in a new tab; "Save as PDF" is in the print box. */
import type { SubInvoice, SubPayment } from "@/lib/api/services/subscriptions";

export interface DocumentContext {
  businessName?: string;
}

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (v?: string | null) =>
  v ? new Date(`${v.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const money = (v: string | number, cur = "KES") =>
  `${cur === "KES" ? "KSh" : cur} ${Number(v).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const isSuccessfulPayment = (p: SubPayment) =>
  p.status === "success";

const row = (label: string, value?: string) =>
  value ? `<tr><th>${esc(label)}</th><td>${esc(value)}</td></tr>` : "";

function open(title: string, badge: string, paid: boolean, body: string) {
  const w = window.open("", "_blank");
  if (!w) {
    window.alert("Your browser blocked the new tab. Allow pop-ups for this site and try again.");
    return;
  }
  w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
*{box-sizing:border-box}body{margin:0;padding:32px;background:#f5f6fd;color:#141c48;font:14px/1.5 system-ui,Segoe UI,sans-serif}
.sheet{max-width:760px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px #0f1b4c1a}
header{display:flex;justify-content:space-between;gap:16px;padding:32px;background:linear-gradient(135deg,#0f1b4c,#7c3aed);color:#fff}
h1{margin:0;font-size:28px}header p{margin:4px 0 0;opacity:.8}
main{padding:32px}.badge{display:inline-block;padding:4px 14px;border-radius:99px;font-weight:700;background:${paid ? "#d1fae5;color:#065f46" : "#fef3c7;color:#92400e"}}
table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:10px 0;border-bottom:1px solid #e5e7eb;text-align:left}td{text-align:right}
th{font-weight:500;color:#64698a}.total{display:flex;justify-content:space-between;margin-top:24px;padding:16px 20px;border-radius:12px;background:#f5f3ff;font-size:20px;font-weight:700}
.foot{margin-top:28px;color:#64698a;font-size:12px}button{display:block;margin:20px auto;padding:10px 22px;border:0;border-radius:8px;background:#7c3aed;color:#fff;font:inherit;cursor:pointer}
@media print{body{background:#fff;padding:0}.sheet{box-shadow:none}button{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><div class="sheet">
<header><div><h1>Dantechdevs StoreHub</h1><p>Subscription billing</p></div><div style="text-align:right"><h1>${esc(badge)}</h1><p>${esc(title)}</p></div></header>
<main>${body}</main></div><button id="print">Print or save as PDF</button></body></html>`);
  w.document.close();
  w.document.getElementById("print")?.addEventListener("click", () => w.print());
}

export function openInvoice(i: SubInvoice, ctx: DocumentContext) {
  const paid = Boolean(i.paid_at) || i.status === "paid";
  const period = i.period_start && i.period_end ? `${day(i.period_start)} to ${day(i.period_end)}` : "";
  open(
    `Invoice ${i.number}`,
    "INVOICE",
    paid,
    `<span class="badge">${paid ? "PAID" : "UNPAID"}</span>
<table>${row("Billed to", ctx.businessName)}${row("Invoice number", i.number)}${row("Description", "StoreHub subscription")}
${row("Billing period", period)}${row("Due date", day(i.due_at))}${row("Paid on", day(i.paid_at))}</table>
<div class="total"><span>${paid ? "Total" : "Amount due"}</span><span>${esc(money(i.amount, i.currency_code))}</span></div>
<p class="foot">${paid ? "Thank you for your payment." : "Pay from the Subscription page with M-Pesa."}</p>`,
  );
}

export function openReceipt(p: SubPayment, invoice: SubInvoice | undefined, ctx: DocumentContext) {
  if (!isSuccessfulPayment(p)) return;
  // receipt = the M-Pesa code; updated_at = when the payment was confirmed.
  const extra = p as SubPayment & { receipt?: string | null; updated_at?: string | null };
  open(
    `Receipt ${p.id}`,
    "RECEIPT",
    true,
    `<span class="badge">PAYMENT RECEIVED</span>
<table>${row("Received from", ctx.businessName)}${row("For invoice", invoice?.number)}${row("Payment method", "M-Pesa")}
${row("M-Pesa code", extra.receipt ?? undefined)}${row("Payment date", day(extra.updated_at ?? p.created_at))}</table>
<div class="total"><span>Amount paid</span><span>${esc(money(p.amount, invoice?.currency_code))}</span></div>
<p class="foot">Thank you for your payment.</p>`,
  );
}
