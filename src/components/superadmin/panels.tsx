import { CreditCard, Hammer, Layers3, ShieldCheck, Shirt, ShoppingBasket, Smartphone, Sparkles, Sprout, Store, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState, type CSSProperties, type DependencyList, type ReactNode, type FormEvent } from "react";

import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { describeApiError, superAdminService } from "@/lib/api";
import { api } from "@/lib/api/client";
import { platformService, type BusinessProfile, type Plan } from "@/lib/api/services/superadmin-platform";

const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
const date = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-KE") : "—");
const field = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const button = "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-50";

const badge = (status: string) => {
  const tone = /^(paid|success|successful|completed)$/i.test(status) ? "active" : /fail|cancel/i.test(status) ? "rejected" : "";
  return <span className={`pill ${tone}`}>{status}</span>;
};

/** Loads data, and reloads when a dependency changes. */
function useLoad<T>(work: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(work, deps);
  const reload = useCallback(
    () => load().then((d) => (setData(d), setError(""))).catch((e) => setError(describeApiError(e))),
    [load],
  );
  useEffect(() => void reload(), [reload]);
  return { data, error, setError, reload };
}

function State({ error, loading, empty }: { error: string; loading: boolean; empty?: boolean }) {
  if (error) return <p role="alert" className="suspended">{error}</p>;
  if (loading) return <p role="status" className="muted">Loading…</p>;
  return empty ? <p className="empty">Nothing to show yet.</p> : null;
}

function Pager({ page, last, go }: { page: number; last: number; go: (p: number) => void }) {
  if (last <= 1) return null;
  return (
    <div className="row">
      <button className={button} disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      <span className="muted">Page {page} of {last}</span>
      <button className={button} disabled={page >= last} onClick={() => go(page + 1)}>Next</button>
    </div>
  );
}

export function Businesses({ query = "", initialStatus = "" }: { query?: string; initialStatus?: string }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(query);
  const [status, setStatus] = useState(initialStatus);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const { data, error, setError, reload } = useLoad(() => platformService.businesses(page, search, status), [page, search, status]);

  const types = useLoad(() => platformService.industries(), []);

  const [rejecting, setRejecting] = useState<{ id: number; name: string } | null>(null);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);

  async function reject() {
    if (!rejecting) return;
    setSending(true);
    try {
      await api.post(`superadmin/businesses/${rejecting.id}/reject`, { reason: reason.trim() });
      if (profile?.id === rejecting.id) await open(rejecting.id);
      setRejecting(null);
      await reload();
    } catch (e) {
      setError(describeApiError(e));
    } finally {
      setSending(false);
    }
  }

  async function change(work: Promise<unknown>, id: number) {
    try {
      await work;
      await open(id);
    } catch (e) {
      setError(describeApiError(e));
    }
  }

  const open = (id: number) =>
    platformService.business(id).then((r) => setProfile(r.data)).catch((e) => setError(describeApiError(e)));

  async function toggle(id: number, name: string, now: "pending" | "active" | "suspended") {
    const next = now === "active" ? "suspended" : "active";
    if (next === "suspended" && !window.confirm(`Suspend ${name}? Its staff will be locked out.`)) return;
    try {
      await superAdminService.setStatus(id, next);
      await reload();
      if (profile?.id === id) await open(id);
    } catch (e) {
      setError(describeApiError(e));
    }
  }

  return (
    <>
      <div className="row">
        <input className="search" aria-label="Search businesses" placeholder="Search by business name" value={search}
          onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        <div className="tabs" role="group" aria-label="Status">
          {([["", "All"], ["pending", "Awaiting approval"], ["active", "Active"], ["suspended", "Suspended"], ["rejected", "Rejected"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={status === value} className={status === value ? "on" : ""} onClick={() => (setStatus(value), setPage(1))}>{label}</button>
          ))}
        </div>
      </div>
      {rejecting ? (
        <section className="card">
          <h2>Reject {rejecting.name}</h2>
          <label className="block">Reason (the owner receives this by email)
            <textarea className={`${field} mt-1 block w-full`} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="mt-2 flex gap-2">
            <button className={button} disabled={sending || reason.trim().length < 5} onClick={() => void reject()}>{sending ? "Sending…" : "Reject and email"}</button>
            <button className={button} disabled={sending} onClick={() => setRejecting(null)}>Cancel</button>
          </div>
        </section>
      ) : null}
      {profile ? (
        <section className="card">
          <div className="row"><h2>{profile.name}</h2><button className={button} onClick={() => setProfile(null)}>Close</button></div>
          <p className="muted">/store/{profile.slug} · {profile.industry ?? "No industry chosen"} · joined {date(profile.created_at)}</p>
          <p>Owner: {profile.owner ? `${profile.owner.name} (${profile.owner.email})` : "—"}</p>
          <p>Contact: {[profile.email, profile.phone].filter(Boolean).join(" · ") || "—"}</p>
          <p>Plan: {profile.plan ?? "No subscription yet"} · Trial ends {date(profile.trial_ends_at)} · Unpaid {ksh(profile.unpaid)}</p>
          <p>{profile.staff} staff · {profile.products} products · {profile.orders} orders</p>
          <label className="mt-3 block">Industry{" "}
            <select className={field} value={profile.industry ?? ""} onChange={(e) => void change(platformService.setIndustry(profile.id, e.target.value), profile.id)}>
              <option value="" disabled>Not chosen</option>
              {types.data?.data.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </label>
          <h2 className="mt-3">Modules for this business</h2>
          <div className="flex flex-wrap gap-3">
            {profile.modules.map((m) => (
              <label key={m.key} className="flex items-center gap-2">
                <input type="checkbox" checked={m.enabled} onChange={() => void change(platformService.setModule(profile.id, m.key, !m.enabled), profile.id)} />
                {m.label}
              </label>
            ))}
          </div>
          <h2 className="mt-3">Recent activity</h2>
          {profile.activity.length === 0 ? <p className="muted">No activity yet.</p> : null}
          {profile.activity.map((a) => <p key={a.id} className="row"><span>{a.action}</span><span className="muted">{date(a.created_at)}</span></p>)}
        </section>
      ) : null}
      <section className="card">
        <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
        {data?.data.length ? (
          <table className="biz">
            <thead><tr><th>Business</th><th>Status</th><th>Registered</th><th>Actions</th></tr></thead>
            <tbody>
              {data.data.map((b) => (
                <tr key={b.id}>
                  <td><span className="biz-name"><span className="biz-initial">{b.name.charAt(0).toUpperCase()}</span>{b.name}</span></td>
                  <td><span className={`pill ${b.status}`}>{b.status}</span></td><td>{date(b.created_at)}</td>
                  <td className="flex gap-2">
                    <button className={button} onClick={() => void open(b.id)}>View</button>
                    <button className={`${button} ${b.status === "active" ? "warn" : "go"}`} onClick={() => void toggle(b.id, b.name, b.status)}>
                      {b.status === "active" ? "Suspend" : b.status === "pending" || String(b.status) === "rejected" ? "Approve" : "Reactivate"}
                    </button>
                    {b.status === "pending" ? (
                      <button className={`${button} suspended`} onClick={() => (setRejecting({ id: b.id, name: b.name }), setReason(""), setError(""))}>Reject</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {data ? <Pager page={page} last={data.meta.last_page} go={setPage} /> : null}
      </section>
    </>
  );
}

export function Plans() {
  const { data, error, setError, reload } = useLoad(() => platformService.plans(), []);
  const [saved, setSaved] = useState("");

  async function save(event: FormEvent<HTMLFormElement>, plan: Plan) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaved("");
    try {
      await platformService.updatePlan(plan.id, {
        name: String(form.get("name")), price: String(form.get("price")),
        ai_monthly_limit: Number(form.get("ai")),
        features: String(form.get("features")).split("\n").map((f) => f.trim()).filter(Boolean),
      });
      await reload();
      setSaved(`${plan.code} plan saved.`);
    } catch (e) {
      setError(describeApiError(e));
    }
  }

  return (
    <>
      <p className="muted">Prices are per month and apply to new invoices. Features are what businesses see; only the AI limit is enforced.</p>
      <State error={error} loading={!data && !error} />
      {saved ? <p role="status" className="active">{saved}</p> : null}
      <div className="cards">
        {data?.data.map((p) => (
          <form key={p.id} className="card flex flex-col gap-3" onSubmit={(e) => void save(e, p)}>
            <Layers3 className="text-violet-600" />
            <h2>{p.name}</h2>
            <p className="text-3xl font-bold">{ksh(p.price)}<span className="muted text-sm"> / month</span></p>
            <ul>{(p.features ?? []).map((f) => <li key={f}>✓ {f}</li>)}<li>✓ {p.ai_monthly_limit} AI requests a month</li></ul>
              <div className="mt-2 grid gap-3">
                <label>Name <input className={`${field} w-full`} name="name" defaultValue={p.name} required /></label>
                <label>Price (KES) <input className={`${field} w-full`} name="price" type="number" min="0" step="0.01" defaultValue={p.price} required /></label>
                <label>AI requests a month <input className={`${field} w-full`} name="ai" type="number" min="0" defaultValue={p.ai_monthly_limit} required /></label>
                <label>Features, one per line <textarea className={`${field} w-full`} name="features" rows={5} defaultValue={(p.features ?? []).join("\n")} /></label>
                <button className={button}>Save {p.name} plan</button>
              </div>
          </form>
        ))}
      </div>
    </>
  );
}

export function Payments() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(() => platformService.payments(page), [page]);
  return (
    <>
      <Summary items={[["Payment scope", "Platform subscriptions", CreditCard], ["Currency", "Kenyan shilling, KES", Layers3], ["Records", data ? String(data.meta.total) : "…", Smartphone]]} />
    <section className="card">
      <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
      {data?.data.length ? (
        <table>
          <thead><tr><th>Date</th><th>Business</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead>
          <tbody>
            {data.data.map((p) => (
              <tr key={p.id}><td>{date(p.created_at)}</td><td>{p.business}</td><td>{ksh(p.amount)}</td><td>{badge(p.status)}</td><td>{p.receipt ?? "—"}</td></tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {data ? <Pager page={page} last={data.meta.last_page} go={setPage} /> : null}
    </section>
      <section className="card">
        <h2>Kenyan payment options</h2>
        <div className="chips"><span>M-Pesa STK Push</span><span>Till Number (planned)</span><span>Paybill (planned)</span><span>Card (planned)</span></div>
      </section>
    </>
  );
}

export function AuditLogs() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(() => platformService.auditLogs(page), [page]);
  return (
    <section className="card">
      <h2>Activity log</h2>
      <p className="muted note">The platform audit trail</p>
      <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
      <ul className="log">
        {data?.data.map((a) => (
          <li key={a.id}>
            <ShieldCheck size={22} />
            <div>
              <b>{a.action.replace(/[._]/g, " ")}</b>
              <span className="muted">{a.user?.name ?? "System"}{a.business_id ? `, business ${a.business_id}` : ""}</span>
            </div>
            <time className="muted">{new Date(a.created_at).toLocaleString("en-KE")}</time>
          </li>
        ))}
      </ul>
      {data ? <Pager page={page} last={data.meta.last_page} go={setPage} /> : null}
    </section>
  );
}

const SLICES = ["var(--primary)", "var(--purple)", "var(--success)", "var(--warning)"];

export function Reports() {
  const { data, error } = useLoad(async () => {
    const [i, t] = await Promise.all([platformService.insights(), platformService.industries()]);
    return { i: i.data, t: t.data.filter((x) => x.businesses > 0).sort((a, b) => b.businesses - a.businesses) };
  }, []);
  if (!data) return <State error={error} loading />;
  const slices = [...data.t.slice(0, 3), ...(data.t.length > 3 ? [{ label: "Other industries", businesses: data.t.slice(3).reduce((n, x) => n + x.businesses, 0) }] : [])];
  return (
    <>
      <div className="mid">
        <section className="card">
          <h2>Platform revenue</h2>
          <p className="muted note">Subscription money collected, KSh</p>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data.i.monthly}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 5" />
              <XAxis dataKey="month" /><YAxis /><Tooltip />
              <Area dataKey="collected" name="Collected" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </section>
        <section className="card">
          <h2>Businesses by industry</h2>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={slices} dataKey="businesses" nameKey="label" innerRadius={55} outerRadius={76} stroke="none">
                {slices.map((x, n) => <Cell key={x.label} fill={SLICES[n]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <ul className="legend">{slices.map((x, n) => <li key={x.label}><i style={{ background: SLICES[n] }} />{x.label}<b>{x.businesses}</b></li>)}</ul>
        </section>
      </div>
      <section className="card">
        <h2>Reporting scope</h2>
        <p className="muted">Platform reports cover businesses, industries and StoreHub subscription money. Each business has its own sales reports.</p>
      </section>
    </>
  );
}

function Summary({ items }: { items: [string, string, LucideIcon][] }) {
  return (
    <div className="summary">
      {items.map(([label, value, Icon]) => (
        <section key={label} className="card"><Icon size={20} /><p className="muted note">{label}</p><b>{value}</b></section>
      ))}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

const HUB_STYLES = [
  [/fashion|cloth/i, Shirt, "#7c3aed"],
  [/electronic/i, Smartphone, "#2563eb"],
  [/grocer|supermarket/i, ShoppingBasket, "#16a34a"],
  [/agric|farm/i, Sprout, "#65a30d"],
  [/beauty|cosmetic/i, Sparkles, "#db2777"],
  [/hardware|building/i, Hammer, "#ea580c"],
  [/restaurant|caf/i, UtensilsCrossed, "#dc2626"],
] as const;

export function Industries() {
  const { data, error } = useLoad(() => platformService.industries(), []);
  const hubs = [...(data?.data ?? [])].sort((a, b) => b.businesses - a.businesses);
  const total = hubs.reduce((sum, t) => sum + t.businesses, 0);
  return (
    <>
      <State error={error} loading={!data && !error} />
      {data ? <p className="muted">{total} {total === 1 ? "business" : "businesses"} across {hubs.length} industries</p> : null}
      <div className="hubs">
        {hubs.map((t) => {
          const [, Icon, colour] = HUB_STYLES.find(([match]) => match.test(t.label)) ?? [null, Store, "#0ea5a4"];
          const share = total ? Math.round((t.businesses / total) * 100) : 0;
          return (
            <section key={t.key} className="hub" style={{ "--c": colour } as CSSProperties}>
              <div className="hub-head">
                <span className="hub-icon"><Icon className="size-6" /></span>
                <div>
                  <h2>{t.hub ?? t.label}</h2>
                  <p className="muted">{t.label}</p>
                </div>
              </div>
              <p><strong>{t.businesses}</strong> <span className="muted">{t.businesses === 1 ? "business" : "businesses"} · {share}%</span></p>
              <div className="hub-bar"><span style={{ width: share + "%" }} /></div>
              <ul>{t.categories.map((c) => <li key={c}>{c}</li>)}</ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

export function Users() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(() => platformService.users(page), [page]);
  return (
    <section className="card">
      <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
      {data?.data.length ? (
        <table className="biz">
          <thead><tr><th>User</th><th>Type</th><th>Businesses</th><th>Joined</th></tr></thead>
          <tbody>
            {data.data.map((u) => (
              <tr key={u.email}>
                <td>
                  <span className="biz-name">
                    <span className="biz-initial">{u.name.charAt(0).toUpperCase()}</span>
                    <span>{u.name}<span className="user-email">{u.email}</span></span>
                  </span>
                </td>
                <td><span className={u.is_super_admin ? "pill boss" : "pill plain"}>{u.is_super_admin ? "Super Admin" : "User"}</span></td>
                <td>{u.businesses}</td>
                <td>{date(u.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {data ? <Pager page={page} last={data.meta.last_page} go={setPage} /> : null}
    </section>
  );
}

export function Transactions() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(() => platformService.transactions(page), [page]);
  return (
    <>
      <Summary items={[["Payment scope", "Shoppers paying businesses", CreditCard], ["Currency", "Kenyan shilling, KES", Layers3], ["Records", data ? String(data.meta.total) : "…", Smartphone]]} />
    <section className="card">
      <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
      {data?.data.length ? <Table head={["Date", "Business", "Phone", "Amount", "Status", "Receipt"]}
        rows={data.data.map((t) => [date(t.created_at), t.business, t.phone, ksh(t.amount), badge(t.status), t.receipt ?? "—"])} /> : null}
      {data ? <Pager page={page} last={data.meta.last_page} go={setPage} /> : null}
    </section>
    </>
  );
}

export function Settings() {
  const { data, error, setError, reload } = useLoad(() => platformService.settings(), []);
  const [saved, setSaved] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    try {
      const form = new FormData(event.currentTarget);
      const body: Record<string, unknown> = Object.fromEntries(form);
      if (form.has("platform_name")) body["tax_draft"] = form.has("tax_draft");
      await api.post("superadmin/billing-settings", body);
      await reload();
      setSaved(true);
    } catch (e) {
      setError(describeApiError(e));
    }
  }
  const values = Object.fromEntries(Object.entries(data?.data ?? {}));
  const editable = [["trial_days", "Free trial (days)", 0, 90], ["due_days", "Invoice due after (days)", 1, 60], ["grace_days", "Grace period (days)", 0, 60]] as const;
  return (
    <section className="card">
      <State error={error} loading={!data && !error} />
      {data ? (
        <form className="settings-form" onSubmit={(e) => void save(e)} onChange={() => setSaved(false)}>
          <h2>Billing</h2>
          <div className="tiles">
            {editable.map(([name, label, min, max]) => (
              <label key={name}>{label}
                <input className={`${field} mt-1 w-full`} name={name} type="number" min={min} max={max} defaultValue={String(values[label] ?? "")} required />
              </label>
            ))}
          </div>
          <button className="save">Save changes</button>
          {saved ? <span role="status" className="active"> Saved.</span> : null}
        </form>
      ) : null}
      {data ? (
        <form className="settings-form mt-4" onSubmit={(e) => void save(e)} onChange={() => setSaved(false)}>
          <h2>Platform configuration</h2>
          <div className="tiles">
            {([["platform_name", "Platform name", "Dantechdevs StoreHub", "text"], ["country", "Default country", "Kenya", "text"], ["currency", "Default currency", "KES", "text"], ["support_email", "Support email", "", "email"]] as const).map(([name, label, fallback, type]) => (
              <label key={name}>{label}<input name={name} type={type} defaultValue={data.profile[name] ?? fallback} required /></label>
            ))}
          </div>
          {editable.map(([name, label]) => <input key={name} type="hidden" name={name} value={String(values[label] ?? "")} />)}
          <label className="check"><input type="checkbox" name="tax_draft" value="1" defaultChecked={data.profile["tax_draft"] === "1"} />Tax configuration draft (KRA eTIMS is not connected)</label>
          <button className="save">Save settings</button>
          {saved ? <span role="status" className="active"> Saved.</span> : null}
        </form>
      ) : null}
      <h2 className="mt-4">All settings</h2>
      <p className="muted">The default plan and M-Pesa mode are changed on the server.</p>
      {data ? (
        <dl className="tiles">
          {Object.entries(data.data).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{String(value)}</dd></div>)}
        </dl>
      ) : null}
    </section>
  );
}
