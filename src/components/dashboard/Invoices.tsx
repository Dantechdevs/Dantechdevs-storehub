import { useCallback, useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeApiError, inventoryService, type Location, type Paginated, type Product } from "@/lib/api";
import { getAll } from "@/lib/api/client";
import { documentService, type PrintableDocument, type SalesDocument } from "@/lib/api/services/documents";

type Line = { product_id: string; description: string; quantity: string; unit_price: string };
const blank: Line = { product_id: "", description: "", quantity: "1", unit_price: "" };
const empty = { customer_name: "", customer_phone: "", due_date: "", discount: "", notes: "" };
const select = "h-10 w-full rounded-md border bg-background px-3 text-sm";
const statusText: Record<SalesDocument["status"], string> = {
  open: "Open", converted: "Invoiced", cancelled: "Cancelled", unpaid: "Unpaid", part_paid: "Part paid", paid: "Paid",
};
const money = (currency: string, value: string | number) =>
  `${currency} ${Number(value).toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

/** Text is added with textContent, so nothing typed into a document can run as code. */
function print(win: Window, d: PrintableDocument) {
  const doc = win.document;
  const add = (parent: Element, tag: string, text = "") =>
    parent.appendChild(Object.assign(doc.createElement(tag), { textContent: text }));
  doc.title = d.number;
  add(doc.head, "style", "body{font-family:sans-serif;margin:32px;color:#111}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left}td+td,th+th{text-align:right}p{margin:4px 0;white-space:pre-line}");
  add(doc.body, "h1", d.business.name);
  add(doc.body, "p", [d.business.address, d.business.phone, d.business.email].filter(Boolean).join(" · "));
  add(doc.body, "h2", `${d.type === "invoice" ? "Invoice" : "Quotation"} ${d.number}${d.status === "cancelled" ? " (CANCELLED)" : ""}`);
  add(doc.body, "p", `To: ${d.customer_name}${d.customer_phone ? `, ${d.customer_phone}` : ""}`);
  add(doc.body, "p", `Date: ${d.issue_date.slice(0, 10)}`);
  if (d.due_date) add(doc.body, "p", `${d.type === "invoice" ? "Pay by" : "Valid until"}: ${d.due_date.slice(0, 10)}`);
  const table = add(doc.body, "table");
  const row = (cells: string[], tag = "td") => {
    const tr = add(table, "tr");
    cells.forEach((c) => add(tr, tag, c));
  };
  row(["Item", "Qty", "Price", "Amount"], "th");
  d.items.forEach((i) => row([i.description, String(i.quantity), money(d.currency_code, i.unit_price), money(d.currency_code, i.line_total)]));
  if (Number(d.discount)) add(doc.body, "p", `Discount: ${money(d.currency_code, d.discount)}`);
  add(doc.body, "h3", `Total: ${money(d.currency_code, d.total)}`);
  if (d.type === "invoice") {
    add(doc.body, "p", `Paid: ${money(d.currency_code, d.amount_paid)}`);
    add(doc.body, "p", `Balance: ${money(d.currency_code, Number(d.total) - Number(d.amount_paid))}`);
    if (d.mpesa && d.status !== "paid" && d.status !== "cancelled")
      add(doc.body, "p", d.mpesa.type === "till" ? `Pay by M-Pesa Till ${d.mpesa.number}` : `Pay by M-Pesa Paybill ${d.mpesa.number}, account ${d.number}`);
  }
  if (d.notes) add(doc.body, "p", d.notes);
  win.print();
}

export function Invoices({ canSell, canSetPrices }: { canSell: boolean; canSetPrices: boolean }) {
  const [type, setType] = useState<"quotation" | "invoice">("quotation");
  const [list, setList] = useState<Paginated<SalesDocument> | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [location, setLocation] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(empty);
  const [lines, setLines] = useState<Line[]>([blank]);
  const [paying, setPaying] = useState<SalesDocument | null>(null);
  const [payment, setPayment] = useState({ amount: "", method: "mpesa", reference: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => documentService.list(type, page, search).then(setList).catch((e) => setError(describeApiError(e))),
    [type, page, search],
  );
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (!canSell) return;
    getAll<Product>("products").then(setProducts).catch((e) => setError(describeApiError(e)));
    inventoryService.locations().then((r) => setLocations(r.data)).catch(() => {});
  }, [canSell]);

  const from = Number(location || locations[0]?.id) || null;
  const total = lines.reduce((sum, l) => sum + Number(l.quantity || 0) * Number(l.unit_price || 0), 0) - Number(form.discount || 0);
  const setLine = (at: number, change: Partial<Line>) => setLines(lines.map((l, i) => (i === at ? { ...l, ...change } : l)));
  const show = (next: "quotation" | "invoice") => (setType(next), setPage(1), setList(null), setPaying(null));

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await load();
      return true;
    } catch (e) {
      setError(describeApiError(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() => documentService.create({
      type,
      customer_name: form.customer_name,
      customer_phone: form.customer_phone || null,
      due_date: form.due_date || null,
      location_id: from,
      discount: Number(form.discount || 0),
      notes: form.notes || null,
      items: lines.map((l) => ({
        product_id: l.product_id ? Number(l.product_id) : null,
        description: l.description,
        quantity: Number(l.quantity),
        unit_price: Number(l.unit_price || 0),
      })),
    }));
    if (saved) {
      setCreating(false);
      setForm(empty);
      setLines([blank]);
    }
  }

  async function openPrint(id: number) {
    const win = window.open("", "_blank"); // open before waiting, or the browser blocks it
    if (!win) return setError("Allow pop-ups to print.");
    try {
      print(win, (await documentService.show(id)).data);
    } catch (e) {
      win.close();
      setError(describeApiError(e));
    }
  }

  async function recordPayment(event: FormEvent) {
    event.preventDefault();
    if (await run(() => documentService.pay(paying!.id, { amount: Number(payment.amount), method: payment.method, reference: payment.reference || null }))) setPaying(null);
  }

  const whatsApp = (d: SalesDocument) => {
    const phone = (d.customer_phone ?? "").replace(/\D/g, "").replace(/^0/, "254");
    const text = `Hello ${d.customer_name}, ${d.type} ${d.number}: ${d.items.map((i) => `${i.quantity} x ${i.description}`).join(", ")}. Total ${money(d.currency_code, d.total)}.`;
    return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null;
  };

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="suspended">{error}</p> : null}

      <section className="card space-y-3">
        <div className="row">
          <div className="flex gap-2">
            {(["quotation", "invoice"] as const).map((t) => (
              <Button key={t} type="button" variant={type === t ? "default" : "outline"} onClick={() => show(t)}>
                {t === "quotation" ? "Quotations" : "Invoices"}
              </Button>
            ))}
          </div>
          {canSell ? <Button type="button" onClick={() => setCreating(!creating)}>{creating ? "Close" : `New ${type}`}</Button> : null}
        </div>
        <Input aria-label="Search" placeholder="Search by number or customer" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
      </section>

      {creating ? (
        <form className="card space-y-3" onSubmit={(e) => void save(e)}>
          <h2>New {type}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input aria-label="Customer name" placeholder="Customer name" required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
            <Input aria-label="Customer phone" placeholder="Phone (optional)" type="tel" value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} />
            <label className="flex items-center gap-2 text-sm whitespace-nowrap">{type === "invoice" ? "Pay by" : "Valid until"}
              <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </label>
          </div>
          {lines.map((line, i) => (
            <div key={i} className="grid gap-2 border-t pt-2 sm:grid-cols-[2fr_2fr_1fr_1fr_auto]">
              <select aria-label="Product" className={select} value={line.product_id} onChange={(e) => {
                const p = products.find((x) => String(x.id) === e.target.value);
                setLine(i, p ? { product_id: e.target.value, description: p.name, unit_price: p.selling_price } : { product_id: "" });
              }}>
                <option value="">Service or other item</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Input aria-label="Description" placeholder="Description" required value={line.description} onChange={(e) => setLine(i, { description: e.target.value })} />
              <Input aria-label="Quantity" type="number" placeholder="Qty" required min={line.product_id ? "1" : "0.01"} step={line.product_id ? "1" : "0.01"} value={line.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
              <Input aria-label="Price" type="number" placeholder="Price" required min="0" step="0.01" disabled={!!line.product_id && !canSetPrices} value={line.unit_price} onChange={(e) => setLine(i, { unit_price: e.target.value })} />
              <Button type="button" variant="outline" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, x) => x !== i))}>Remove</Button>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setLines([...lines, blank])}>Add line</Button>
          <div className="grid gap-3 sm:grid-cols-3">
            {canSetPrices ? <Input aria-label="Discount" type="number" min="0" step="0.01" placeholder="Discount amount" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /> : null}
            {type === "invoice" && locations.length > 1 ? (
              <select aria-label="Take goods from" className={select} value={location} onChange={(e) => setLocation(e.target.value)}>
                {locations.map((l) => <option key={l.id} value={l.id}>Goods from {l.name}</option>)}
              </select>
            ) : null}
            <Input aria-label="Notes" placeholder="Notes or terms (optional)" maxLength={1000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="row">
            <strong>Total: {money("KES", total)}</strong>
            <Button type="submit" disabled={busy}>Save {type}</Button>
          </div>
          {type === "invoice" ? <p className="muted">Saving an invoice removes its products from stock.</p> : null}
        </form>
      ) : null}

      {paying ? (
        <form className="card grid gap-3 sm:grid-cols-4" onSubmit={(e) => void recordPayment(e)}>
          <h2 className="sm:col-span-4">Payment for {paying.number}</h2>
          <Input aria-label="Amount" type="number" min="0.01" step="0.01" required value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} />
          <select aria-label="Method" className={select} value={payment.method} onChange={(e) => setPayment({ ...payment, method: e.target.value })}>
            <option value="mpesa">M-Pesa</option><option value="cash">Cash</option><option value="bank">Bank</option>
          </select>
          <Input aria-label="Reference" placeholder="M-Pesa code or reference" maxLength={60} value={payment.reference} onChange={(e) => setPayment({ ...payment, reference: e.target.value })} />
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>Record</Button>
            <Button type="button" variant="outline" onClick={() => setPaying(null)}>Close</Button>
          </div>
        </form>
      ) : null}

      <section className="card space-y-3">
        {!list && !error ? <p className="muted">Loading…</p> : null}
        {list && list.data.length === 0 ? <p className="muted">{search ? "Nothing matches." : `No ${type}s yet.`}</p> : null}
        {list?.data.map((d) => (
          <div key={d.id} className="row flex-wrap border-t pt-2 text-sm">
            <span><strong>{d.number}</strong><span className="muted block">{d.customer_name} · {d.issue_date.slice(0, 10)}</span></span>
            <span>{money(d.currency_code, d.total)}{d.status === "part_paid" ? <span className="muted block">Balance {money(d.currency_code, Number(d.total) - Number(d.amount_paid))}</span> : null}</span>
            <span className={d.status === "paid" || d.status === "converted" ? "active" : d.status === "open" ? "tag" : "suspended"}>{statusText[d.status]}</span>
            <span className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => void openPrint(d.id)}>Print / PDF</Button>
              {whatsApp(d) && d.status !== "cancelled" ? <Button size="sm" variant="outline" asChild><a href={whatsApp(d)!} target="_blank" rel="noreferrer">WhatsApp</a></Button> : null}
              {canSell && d.status === "open" ? <Button type="button" size="sm" disabled={busy}
                onClick={() => window.confirm(`Create an invoice from ${d.number}? Its products leave stock.`) && void run(() => documentService.invoice(d.id, from))}>Make invoice</Button> : null}
              {canSell && (d.status === "unpaid" || d.status === "part_paid") ? <Button type="button" size="sm" onClick={() => {
                setPaying(d);
                setPayment({ amount: (Number(d.total) - Number(d.amount_paid)).toFixed(2), method: "mpesa", reference: "" });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}>Record payment</Button> : null}
              {canSell && (d.status === "open" || d.status === "unpaid") ? <Button type="button" size="sm" variant="outline" disabled={busy}
                onClick={() => window.confirm(`Cancel ${d.number}?`) && void run(() => documentService.cancel(d.id))}>Cancel</Button> : null}
            </span>
          </div>
        ))}
        {list && list.meta.last_page > 1 ? (
          <div className="row">
            <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className="muted">Page {page} of {list.meta.last_page}</span>
            <Button type="button" variant="outline" disabled={page >= list.meta.last_page} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
