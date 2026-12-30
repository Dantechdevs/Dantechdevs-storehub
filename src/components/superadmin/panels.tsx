import { useCallback, useEffect, useState, type DependencyList, type FormEvent } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { describeApiError, superAdminService, type PlatformOverview } from "@/lib/api";
import { platformService, type BusinessProfile, type Plan } from "@/lib/api/services/superadmin-platform";

const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
const date = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-KE") : "—");
const field = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const button = "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-50";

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
  return empty ? <p className="muted">Nothing to show yet.</p> : null;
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

export function Overview() {
  const { data, error } = useLoad(
    async () => {
      const [o, i] = await Promise.all([superAdminService.overview(), platformService.insights()]);
      return { o: o.data as PlatformOverview, i: i.data };
    },
    [],
  );
  if (!data) return <State error={error} loading />;
  const { o, i } = data;
  const stats: [string, string, string][] = [
    ["Total businesses", o.businesses.toLocaleString(), "blue"],
    ["Active businesses", o.active.toLocaleString(), "green"],
    ["Suspended", o.suspended.toLocaleString(), "red"],
    ["On trial", i.on_trial.toLocaleString(), "violet"],
    ["Platform users", o.users.toLocaleString(), "teal"],
    ["Monthly plan value", ksh(i.monthly_plan_value), "blue"],
    ["Collected this month", ksh(i.collected_this_month), "green"],
    [`Unpaid invoices (${i.overdue_invoices} overdue)`, ksh(i.outstanding), "orange"],
  ];
  return (
    <>
      <div className="stats">
        {stats.map(([label, value, color]) => (
          <div key={label} className="stat" style={{ "--c": `var(--sa-${color})` } as React.CSSProperties}>
            <div>{label}<strong>{value}</strong></div>
          </div>
        ))}
      </div>
      <div className="mid">
        {([["businesses", "New businesses, last 6 months"], ["collected", "Subscription money collected (KSh)"]] as const).map(([key, title]) => (
          <section key={key} className="card">
            <h2>{title}</h2>
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={i.monthly}>
                <CartesianGrid vertical={false} stroke="var(--sa-line)" />
                <XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip />
                {key === "businesses"
                  ? <Bar dataKey={key} name="Businesses" fill="var(--sa-blue)" radius={3} />
                  : <Line dataKey={key} name="Collected" stroke="var(--sa-violet)" strokeWidth={2} />}
              </ComposedChart>
            </ResponsiveContainer>
          </section>
        ))}
      </div>
    </>
  );
}

export function Businesses() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const { data, error, setError, reload } = useLoad(() => platformService.businesses(page, search, status), [page, search, status]);

  const open = (id: number) =>
    platformService.business(id).then((r) => setProfile(r.data)).catch((e) => setError(describeApiError(e)));

  async function toggle(id: number, name: string, now: "active" | "suspended") {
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
        <select className={field} aria-label="Status" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
      </div>
      {profile ? (
        <section className="card">
          <div className="row"><h2>{profile.name}</h2><button className={button} onClick={() => setProfile(null)}>Close</button></div>
          <p className="muted">/store/{profile.slug} · {profile.industry ?? "No industry chosen"} · joined {date(profile.created_at)}</p>
          <p>Owner: {profile.owner ? `${profile.owner.name} (${profile.owner.email})` : "—"}</p>
          <p>Contact: {[profile.email, profile.phone].filter(Boolean).join(" · ") || "—"}</p>
          <p>Plan: {profile.plan ?? "No subscription yet"} · Trial ends {date(profile.trial_ends_at)} · Unpaid {ksh(profile.unpaid)}</p>
          <p>{profile.staff} staff · {profile.products} products · {profile.orders} orders</p>
        </section>
      ) : null}
      <section className="card">
        <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
        {data?.data.length ? (
          <table>
            <thead><tr><th>Business</th><th>Status</th><th>Registered</th><th>Actions</th></tr></thead>
            <tbody>
              {data.data.map((b) => (
                <tr key={b.id}>
                  <td>{b.name}</td><td className={b.status}>{b.status}</td><td>{date(b.created_at)}</td>
                  <td className="flex gap-2">
                    <button className={button} onClick={() => void open(b.id)}>View</button>
                    <button className={button} onClick={() => void toggle(b.id, b.name, b.status)}>
                      {b.status === "active" ? "Suspend" : "Reactivate"}
                    </button>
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
      await platformService.updatePlan(plan.id, { name: String(form.get("name")), price: String(form.get("price")) });
      await reload();
      setSaved(`${plan.code} plan saved.`);
    } catch (e) {
      setError(describeApiError(e));
    }
  }

  return (
    <section className="card">
      <p className="muted">Prices are per month. A new price applies to invoices raised from now on.</p>
      <State error={error} loading={!data && !error} />
      {saved ? <p role="status" className="active">{saved}</p> : null}
      {data?.data.map((p) => (
        <form key={p.id} className="row" style={{ padding: "10px 0" }} onSubmit={(e) => void save(e, p)}>
          <strong>{p.code}</strong>
          <label>Name <input className={field} name="name" defaultValue={p.name} required /></label>
          <label>Price ({p.currency_code}) <input className={field} name="price" type="number" min="0" step="0.01" defaultValue={p.price} required /></label>
          <button className={button}>Save</button>
        </form>
      ))}
    </section>
  );
}

export function Payments() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(() => platformService.payments(page), [page]);
  return (
    <section className="card">
      <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
      {data?.data.length ? (
        <table>
          <thead><tr><th>Date</th><th>Business</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead>
          <tbody>
            {data.data.map((p) => (
              <tr key={p.id}><td>{date(p.created_at)}</td><td>{p.business}</td><td>{ksh(p.amount)}</td><td>{p.status}</td><td>{p.receipt ?? "—"}</td></tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {data ? <Pager page={page} last={data.meta.last_page} go={setPage} /> : null}
    </section>
  );
}

export function AuditLogs() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(() => platformService.auditLogs(page), [page]);
  return (
    <section className="card">
      <State error={error} loading={!data && !error} empty={data?.data.length === 0} />
      {data?.data.length ? (
        <table>
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Business ID</th></tr></thead>
          <tbody>
            {data.data.map((a) => (
              <tr key={a.id}><td>{new Date(a.created_at).toLocaleString("en-KE")}</td><td>{a.user?.name ?? "System"}</td><td>{a.action}</td><td>{a.business_id ?? "—"}</td></tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {data ? <Pager page={page} last={data.meta.last_page} go={setPage} /> : null}
    </section>
  );
}
