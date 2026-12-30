import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, apiRequest, getList } from "@/lib/api/client";
import { describeApiError } from "@/lib/api";
import { PhotoImportCard } from "@/components/dashboard/PhotoImportCard";

type Row = Record<string, any>;
const box = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";
const main = "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const soft = "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-100 disabled:opacity-50";
const ksh = (v: unknown) => `KSh ${Number(v).toLocaleString("en-KE")}`;

/** Loads up to 5 pages of a list, and runs changes while showing errors. */
function useRows(path: string, enabled = true) {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    const all: Row[] = [];
    for (let page = 1; page <= 5; page++) {
      const r = await getList<Row>(path, { page, per_page: 100 });
      all.push(...r.data);
      if (page >= r.meta.last_page) break;
    }
    setRows(all);
    setLoaded(true);
  }, [path]);
  useEffect(() => void (enabled && load().catch((e) => setError(describeApiError(e)))), [load, enabled]);
  async function act(work: () => Promise<unknown>) {
    setError("");
    try {
      await work();
      await load();
      return true;
    } catch (e) {
      setError(describeApiError(e));
      return false;
    }
  }
  return { rows, error, act, loaded };
}

function Page({ title, search, setSearch, error, action, children }: {
  title: string; search: string; setSearch: (v: string) => void; error: string; action?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <section className="card space-y-3">
        <div className="row"><h2>{title}</h2>{action}</div>
        <input className={box} aria-label={`Search ${title}`} placeholder={`Search ${title.toLowerCase()}`} value={search} onChange={(e) => setSearch(e.target.value)} />
        {error ? <p role="alert" className="suspended">{error}</p> : null}
      </section>
      {children}
    </div>
  );
}
const has = (text: unknown, q: string) => String(text ?? "").toLowerCase().includes(q.toLowerCase());

/** First-run helper: pick the kind of shop and get matching starter categories. */
function ShopTypePicker({ onDone }: { onDone: () => Promise<boolean> }) {
  const [types, setTypes] = useState<{ key: string; label: string; categories: string[] }[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get<{ data: { types: typeof types } }>("settings/shop-type").then((r) => setTypes(r.data.types)).catch((e) => setError(describeApiError(e)));
  }, []);
  return (
    <section className="card space-y-3">
      <h2>What kind of shop do you run?</h2>
      <p className="muted">We will add starter categories for your shop. You can rename or add more later.</p>
      {error ? <p role="alert" className="suspended">{error}</p> : null}
      <div className={grid}>
        {types.map((t) => (
          <button key={t.key} className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-indigo-400"
            onClick={() => void api.post("settings/shop-type", { type: t.key }).then(onDone).catch((e) => setError(describeApiError(e)))}>
            <strong className="block">{t.label}</strong>
            <span className="muted">{t.categories.join(", ")}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Products({ canSetUp }: { storeUrl?: string; canSetUp: boolean }) {
  const { rows, error, act } = useRows("products");
  const cats = useRows("categories");
  const [q, setQ] = useState("");
  const [noPhoto, setNoPhoto] = useState(false);
  const [edit, setEdit] = useState<Row | null>(null);
  const [options, setOptions] = useState<Row | null>(null);
  const [sizes, setSizes] = useState("");
  const [colours, setColours] = useState("");
  const split = (v: string) => [...new Map(v.split(",").map((x) => x.trim()).filter(Boolean).map((x) => [x.toLowerCase(), x])).values()];
  async function addOptions(e: FormEvent) {
    e.preventDefault();
    const body = { ...(split(sizes).length ? { sizes: split(sizes) } : {}), ...(split(colours).length ? { colours: split(colours) } : {}) };
    if (await act(() => api.post(`products/${options!["id"]}/variants`, body))) {
      setOptions(null);
      setSizes("");
      setColours("");
    }
  }
  const fields = [["name", "Name"], ["sku", "SKU"], ["selling_price", "Selling price"], ["compare_at_price", "Old price (optional, shows a discount)"], ["cost_price", "Cost price"], ["description", "Description"]] as const;
  async function save(e: FormEvent) {
    e.preventDefault();
    const { id, category_id, name, sku, selling_price, compare_at_price, cost_price, description } = edit!;
    const body = { category_id: category_id ? Number(category_id) : null, name, sku, selling_price, compare_at_price: compare_at_price || null, cost_price: cost_price || 0, description: description || null, apply_price_to_all: !!edit!["apply_price_to_all"] };
    const ok = await act(() => (id ? apiRequest(`products/${id}`, { method: "PUT", body }) : api.post("products", body)));
    if (ok) setEdit(null);
  }
  const missing = rows.filter((p) => !p["image_url"]).length;
  const onlyMissing = noPhoto && missing > 0;
  return (
    <Page title="Products" search={q} setSearch={setQ} error={error} action={<button className={main} onClick={() => setEdit({})}>Add product</button>}>
      <PhotoImportCard />
      {rows.length > 0 ? (
        <section className={`card flex flex-wrap items-center justify-between gap-3 ${missing ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
          <p className={`text-sm font-medium ${missing ? "text-amber-800" : "text-emerald-800"}`}>
            {missing
              ? `${missing} product${missing === 1 ? "" : "s"} without a photo`
              : "All products have photos ✓"}
          </p>
          {missing ? (
            <button type="button" aria-pressed={onlyMissing} className={onlyMissing ? main : soft} onClick={() => setNoPhoto(!noPhoto)}>
              {onlyMissing ? "Show all products" : "Show only these"}
            </button>
          ) : null}
        </section>
      ) : null}
      {canSetUp && cats.loaded && cats.rows.length === 0 && !edit ? <ShopTypePicker onDone={() => cats.act(async () => {})} /> : null}
      {edit ? (
        <form className="card space-y-2" onSubmit={save}>
          <h2>{edit["id"] ? "Edit product" : "New product"}</h2>
          {fields.map(([key, label]) => (
            <label key={key} className="block text-sm">{label}
              <input className={box} required={!["compare_at_price", "cost_price", "description"].includes(key)} value={edit[key] ?? ""}
                type={key.endsWith("price") ? "number" : "text"} min="0" step="0.01" onChange={(e) => setEdit({ ...edit, [key]: e.target.value })} />
            </label>
          ))}
          <label className="block text-sm">Category
            <select className={box} value={edit["category_id"] ?? ""} onChange={(e) => setEdit({ ...edit, category_id: e.target.value })}>
              <option value="">No category</option>{cats.rows.map((c) => <option key={c["id"]} value={c["id"]}>{c["name"]}</option>)}
            </select>
          </label>
          <button type="button" className={soft} onClick={() => { const name = window.prompt("New category name"); if (name) void cats.act(() => api.post("categories", { name })); }}>New category</button>
          {edit["base_name"] ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!edit["apply_price_to_all"]} onChange={(e) => setEdit({ ...edit, apply_price_to_all: e.target.checked })} />
              Use these prices for all sizes and colours
            </label>
          ) : null}
          <button className={main}>Save</button> <button type="button" className={soft} onClick={() => setEdit(null)}>Cancel</button>
        </form>
      ) : null}
      {options ? (
        <form className="card space-y-2" onSubmit={addOptions}>
          <h2>Sizes and colours for {options["base_name"] ?? options["name"]}</h2>
          <p className="muted">Separate with commas. Each combination gets its own SKU, price and stock. {options["base_name"] ? "" : "Any stock you already have stays with the first combination."}</p>
          <label className="block text-sm">Sizes
            <input className={box} placeholder="S, M, L, XL" value={sizes} onChange={(e) => setSizes(e.target.value)} />
          </label>
          <label className="block text-sm">Colours
            <input className={box} placeholder="Black, White" value={colours} onChange={(e) => setColours(e.target.value)} />
          </label>
          <button className={main} disabled={!split(sizes).length && !split(colours).length}>Add combinations</button>{" "}
          <button type="button" className={soft} onClick={() => setOptions(null)}>Cancel</button>
        </form>
      ) : null}
      <div className={grid}>
        {rows.filter((p) => has(`${p["name"]} ${p["sku"]}`, q) && (!onlyMissing || !p["image_url"])).map((p) => (
          <article key={p["id"]} className="card space-y-2">
            <div className="relative grid h-36 place-items-center overflow-hidden rounded-lg bg-slate-100 text-4xl font-bold text-slate-300">
              {p["image_url"] ? <img src={p["image_url"]} alt={p["name"]} className="absolute inset-0 h-full w-full object-contain p-2" /> : String(p["name"]).charAt(0).toUpperCase()}
            </div>
            <p className="row">
              <label className={`${soft} cursor-pointer`}>
                {p["image_url"] ? "Change photo" : "Add photo"}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (file.size > 2 * 1024 * 1024) return window.alert("Photos must be 2 MB or smaller.");
                  const fd = new FormData();
                  fd.append("image", file);
                  void act(() => apiRequest(`products/${p["id"]}/image`, { method: "POST", body: fd }));
                }} />
              </label>
              {p["image_url"] ? <button className={soft} onClick={() => void act(() => apiRequest(`products/${p["id"]}/image`, { method: "DELETE" }))}>Remove</button> : null}
            </p>
            <h2>{p["name"]}</h2>
            <p className="muted">{p["sku"]}</p>
            <p><strong>{ksh(p["selling_price"])}</strong>
              {Number(p["compare_at_price"]) > Number(p["selling_price"]) ? <s className="muted ml-2">{ksh(p["compare_at_price"])}</s> : null}</p>
            <p className="row">
              <button className={soft} onClick={() => (setEdit(p), window.scrollTo(0, 0))}>Edit</button>
              <button className={soft} onClick={() => (setOptions(p), window.scrollTo(0, 0))}>Sizes and colours</button>
              <button className={`${soft} text-red-600`} onClick={() => window.confirm(`Delete ${p["name"]}?`) && void act(() => apiRequest(`products/${p["id"]}`, { method: "DELETE" }))}>Delete</button>
            </p>
          </article>
        ))}
      </div>
    </Page>
  );
}

async function receipt(id: number) {
  const win = window.open("", "_blank"); // open before waiting, or the browser blocks it
  if (!win) return;
  const { data: o } = await api.get<{ data: Row }>(`orders/${id}`);
  const doc = win.document;
  const line = (text: string) => doc.body.appendChild(Object.assign(doc.createElement("p"), { textContent: text }));
  line(`Receipt ${o["order_number"]} · ${new Date(o["created_at"]).toLocaleString("en-KE")}`);
  (o["items"] as Row[]).forEach((i) => line(`${i["quantity"]} × ${i["name"]} = ${ksh(i["line_total"])}`));
  line(`Total ${ksh(o["total"])} (${o["payment_status"]})`);
  win.print();
}

export function Orders({ children, canSell }: { children?: ReactNode; canSell: boolean }) {
  const { rows, error, act } = useRows("orders");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  return (
    <Page title="Orders" search={q} setSearch={setQ} error={error}>
      <p className="row">{["all", "pending", "completed", "cancelled"].map((s) => <button key={s} className={status === s ? main : soft} onClick={() => setStatus(s)}>{s}</button>)}</p>
      <div className={grid}>
        {rows.filter((o) => (status === "all" || o["status"] === status) && has(o["order_number"], q)).map((o) => (
          <article key={o["id"]} className="card space-y-2">
            <p className="row"><strong>{o["order_number"]}</strong><span className="tag">{o["status"]}</span></p>
            <p className="row"><span>{ksh(o["total"])}</span><span className={o["payment_status"] === "paid" ? "active" : "suspended"}>{o["payment_status"]}</span></p>
            <p className="row">
              <button className={soft} onClick={() => void act(() => receipt(o["id"]))}>Print receipt</button>
              {canSell && o["status"] === "pending" ? <>
                <button className={soft} onClick={() => void act(() => api.post(`orders/${o["id"]}/complete`))}>Complete</button>
                <button className={soft} onClick={() => window.confirm("Cancel this order?") && void act(() => api.post(`orders/${o["id"]}/cancel`))}>Cancel</button>
              </> : null}
            </p>
          </article>
        ))}
      </div>
      {children}
    </Page>
  );
}

export function Customers({ canSell }: { canSell: boolean }) {
  const { rows, error, act } = useRows("customers");
  const orders = useRows("orders").rows;
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", email: "" });
  async function add(e: FormEvent) {
    e.preventDefault();
    if (await act(() => api.post("customers", { ...form, email: form.email || null }))) setForm({ name: "", phone: "", email: "" });
  }
  return (
    <Page title="Customers" search={q} setSearch={setQ} error={error}>
      {canSell ? <form className="card grid gap-2 sm:grid-cols-4" onSubmit={add}>
        {(["name", "phone", "email"] as const).map((k) => <input key={k} className={box} aria-label={k} placeholder={k} required={k !== "email"} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />)}
        <button className={main}>Add customer</button>
      </form> : null}
      <div className={grid}>
        {rows.filter((c) => has(`${c["name"]} ${c["phone"]}`, q)).map((c) => {
          const history = orders.filter((o) => o["customer_id"] === c["id"]);
          const phone = String(c["phone"] ?? "").replace(/\D/g, "").replace(/^0/, "254");
          return (
            <article key={c["id"]} className="card space-y-2">
              <h2>{c["name"]}</h2>
              <p className="muted">{c["phone"]} {c["email"]}</p>
              <details><summary>{history.length} recent orders</summary>
                {history.map((o) => <p key={o["id"]} className="row"><span>{o["order_number"]}</span><span>{ksh(o["total"])}</span></p>)}
              </details>
              {phone ? <a className={soft} href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">WhatsApp</a> : null}
            </article>
          );
        })}
      </div>
    </Page>
  );
}

export function Stock({ canEdit }: { canEdit: boolean }) {
  const { rows, error, act } = useRows("inventory");
  const products = useRows("products").rows;
  const places = useRows("locations").rows;
  const suppliers = useRows("suppliers", canEdit).rows;
  const batches = useRows("inventory/batches");
  const [delivery, setDelivery] = useState({ supplier_id: "", batch_number: "", expiry_date: "" });
  const [soon, setSoon] = useState(false);
  const [q, setQ] = useState("");
  const [low, setLow] = useState(false);
  const [f, setF] = useState({ product_id: "", location_id: "", quantity: "", note: "" });
  const name = (list: Row[], id: unknown) => list.find((x) => x["id"] === id)?.["name"] ?? `#${id}`;
  // A handheld scanner types the QR link into the box: keep only the product name.
  const scan = (v: string) => setQ(v.includes("?q=") ? decodeURIComponent(v.split("?q=")[1]!) : v);
  async function move(kind: "receive" | "adjust") {
    const body = { product_id: Number(f.product_id), location_id: Number(f.location_id || places[0]?.["id"]), quantity: Number(f.quantity), note: f.note || null };
    const details = kind === "receive" ? {
      supplier_id: delivery.supplier_id ? Number(delivery.supplier_id) : null,
      batch_number: delivery.batch_number || null,
      expiry_date: delivery.expiry_date || null,
    } : {};
    if (await act(() => api.post(`inventory/${kind}`, { ...body, ...details }))) {
      setF({ ...f, quantity: "", note: "" });
      if (kind === "receive") setDelivery({ ...delivery, batch_number: "", expiry_date: "" });
      await batches.act(async () => {});
    }
  }
  async function writeOff(batch: Row) {
    const note = window.prompt(`Remove ${batch["quantity"]} × ${batch["product"]} from stock. Reason:`, batch["days_left"] < 0 ? "Expired" : "Damaged");
    if (note && (await batches.act(() => api.post(`inventory/batches/${batch["id"]}/write-off`, { note })))) await act(async () => {});
  }
  const shown = batches.rows.filter((b) => (!soon || (b["days_left"] !== null && b["days_left"] <= 30)) && has(`${b["product"]} ${b["batch_number"] ?? ""}`, q));
  const due = (days: number | null) => days === null ? "No expiry date" : days < 0 ? "Expired" : days === 0 ? "Expires today" : `${days} day${days === 1 ? "" : "s"} left`;
  return (
    <Page title="Inventory" search={q} setSearch={scan} error={error} action={<button className={low ? main : soft} aria-pressed={low} onClick={() => setLow(!low)}>Low stock only</button>}>
      {canEdit ? <section className="card grid gap-2 sm:grid-cols-4">
        {([["product_id", "Product", products], ["location_id", "Location", places]] as const).map(([k, label, list]) => (
          <select key={k} className={box} aria-label={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
            <option value="">{label}</option>{list.map((x) => <option key={x["id"]} value={x["id"]}>{x["name"]}</option>)}
          </select>
        ))}
        <input className={box} type="number" aria-label="Quantity" placeholder="Quantity" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />
        <input className={box} aria-label="Note" placeholder="Note (needed to adjust)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        <p className="muted sm:col-span-4">Delivery details (optional, used when receiving)</p>
        <select className={box} aria-label="Supplier" value={delivery.supplier_id} onChange={(e) => setDelivery({ ...delivery, supplier_id: e.target.value })}>
          <option value="">Supplier</option>{suppliers.map((x) => <option key={x["id"]} value={x["id"]}>{x["name"]}</option>)}
        </select>
        <input className={box} aria-label="Batch number" placeholder="Batch number" maxLength={60} value={delivery.batch_number} onChange={(e) => setDelivery({ ...delivery, batch_number: e.target.value })} />
        <label className="flex items-center gap-2 text-sm sm:col-span-2">Expiry date
          <input className={box} type="date" value={delivery.expiry_date} onChange={(e) => setDelivery({ ...delivery, expiry_date: e.target.value })} />
        </label>
        <button className={main} disabled={!f.product_id || !(Number(f.quantity) > 0)} onClick={() => void move("receive")}>Receive stock</button>
        <button className={soft} disabled={!f.product_id || !Number(f.quantity) || !f.note} onClick={() => void move("adjust")}>Adjust (+ or −)</button>
      </section> : null}
      <div className={grid}>
        {rows.filter((r) => (!low || r["quantity"] <= r["reorder_level"]) && has(name(products, r["product_id"]), q)).map((r) => (
          <article key={r["id"]} className="card space-y-2">
            <h2>{name(products, r["product_id"])}</h2>
            <p className="row"><span>{name(places, r["location_id"])}</span><strong className={r["quantity"] <= r["reorder_level"] ? "suspended" : "active"}>{r["quantity"]} in stock</strong></p>
            <label className="block text-sm">Reorder level
              <input className={box} type="number" min="0" disabled={!canEdit} defaultValue={r["reorder_level"]}
                onBlur={(e) => Number(e.target.value) !== r["reorder_level"] && void act(() => apiRequest(`inventory/${r["id"]}/reorder-level`, { method: "PUT", body: { reorder_level: Number(e.target.value) } }))} />
            </label>
          </article>
        ))}
      </div>
      <section className="card space-y-3">
        <div className="row"><h2>Batches and expiry</h2><button className={soon ? main : soft} aria-pressed={soon} onClick={() => setSoon(!soon)}>Expired or within 30 days</button></div>
        {batches.error ? <p role="alert" className="suspended">{batches.error}</p> : null}
        {batches.loaded && shown.length === 0 ? <p className="muted">{soon ? "Nothing is expiring in the next 30 days." : "No batches yet. Add a batch number or expiry date when you receive stock."}</p> : null}
        {shown.map((b) => (
          <div key={b["id"]} className="row border-t pt-2 text-sm">
            <span><strong>{b["product"]}</strong>
              <span className="muted block">{[b["batch_number"] && `Batch ${b["batch_number"]}`, b["supplier"], b["location"]].filter(Boolean).join(" · ")}</span>
            </span>
            <span>{b["quantity"]} left</span>
            <span className={b["days_left"] !== null && b["days_left"] <= 30 ? "suspended" : "muted"}>{b["expiry_date"] ? `${b["expiry_date"]} · ` : ""}{due(b["days_left"])}</span>
            {canEdit ? <button className={soft} onClick={() => void writeOff(b)}>Write off</button> : null}
          </div>
        ))}
      </section>
    </Page>
  );
}
