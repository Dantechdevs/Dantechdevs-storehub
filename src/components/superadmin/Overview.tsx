import { ArrowRight, Building2, Clock3, CreditCard, Layers3, ShieldAlert, Store, Users, Wallet } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { describeApiError, superAdminService, type PlatformOverview } from "@/lib/api";
import { platformService, type AuditEntry, type Insights } from "@/lib/api/services/superadmin-platform";

const ksh = (n: number) => `KSh ${Number(n).toLocaleString("en-KE")}`;
const date = (v: string) => new Date(v).toLocaleDateString("en-KE");
const SLICES = ["var(--primary)", "var(--purple)", "var(--success)", "var(--warning)", "var(--navy)", "#0ea5a4", "#ec4899", "#64748b", "#ea580c"];

type Recent = { id: number; name: string; status: string; created_at: string };
type Industry = { label: string; businesses: number };
type Data = {
  o: PlatformOverview;
  i: Insights;
  recent: Recent[];
  pending: number;
  industries: Industry[];
  activity: AuditEntry[];
};

async function loadOverview(): Promise<Data> {
  const [o, i, recent, pending, industries, activity] = await Promise.all([
    superAdminService.overview(),
    platformService.insights(),
    platformService.businesses(1, "", ""),
    platformService.businesses(1, "", "pending"),
    platformService.industries(),
    platformService.auditLogs(1),
  ]);
  return {
    o: o.data as PlatformOverview,
    i: i.data,
    recent: recent.data.slice(0, 5),
    pending: pending.meta.total,
    industries: industries.data.filter((t) => t.businesses > 0).sort((a, b) => b.businesses - a.businesses),
    activity: activity.data.slice(0, 6),
  };
}

function Panel({ title, note, action, children }: { title: string; note: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="row">
        <div>
          <h2>{title}</h2>
          <p className="muted note">{note}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Overview({ onOpen }: { onOpen: (tab: string, status?: string, search?: string) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [months, setMonths] = useState(6);
  useEffect(() => {
    loadOverview().then(setData, (e) => setError(describeApiError(e)));
  }, []);

  if (error) return <p role="alert" className="suspended">{error}</p>;
  if (!data) return <p role="status" className="muted">Loading…</p>;
  const { o, i, recent, pending, industries, activity } = data;
  const chosen = industries.reduce((sum, t) => sum + t.businesses, 0);
  // Businesses with no industry, so the chart adds up to every business.
  const unassigned = Math.max(0, o.businesses - chosen);
  const slices = unassigned ? [...industries, { label: "Other or not chosen", businesses: unassigned }] : industries;

  const metrics = [
    ["Registered businesses", o.businesses.toLocaleString(), Building2],
    ["Active businesses", o.active.toLocaleString(), Store],
    ["Monthly plan value", ksh(i.monthly_plan_value), Wallet],
    ["Platform users", o.users.toLocaleString(), Users],
  ] as const;
  const more = [
    ["On trial", i.on_trial.toLocaleString(), Layers3],
    ["Suspended", o.suspended.toLocaleString(), ShieldAlert],
    ["Collected this month", ksh(i.collected_this_month), CreditCard],
    [`Unpaid (${i.overdue_invoices} overdue)`, ksh(i.outstanding), Clock3],
  ] as const;
  const link = (label: string, tab: string, status?: string) => (
    <button type="button" className="link" onClick={() => onOpen(tab, status)}>
      {label} <ArrowRight size={14} />
    </button>
  );

  return (
    <>
      <div className="stats">
        {metrics.map(([label, value, Icon]) => (
          <div key={label} className="metric">
            <div className="row">
              <span className="muted">{label}</span>
              <span className="chip"><Icon size={16} /></span>
            </div>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="strip">
        {more.map(([label, value, Icon]) => (
          <div key={label}>
            <Icon size={20} />
            <span>
              <span className="muted">{label}</span>
              <strong>{value}</strong>
            </span>
          </div>
        ))}
      </div>

      {pending > 0 ? (
        <div className="banner row">
          <span>
            <strong>{pending} {pending === 1 ? "business is" : "businesses are"} waiting for your review</strong>
          </span>
          {link("Review", "Businesses", "pending")}
        </div>
      ) : null}

      <div className="mid">
        <Panel
          title="Subscription money collected"
          note={`Last ${months} months, KSh`}
          action={
            <div className="tabs" role="group" aria-label="Period">
              {[6, 3].map((n) => (
                <button key={n} type="button" aria-pressed={months === n} className={months === n ? "on" : ""} onClick={() => setMonths(n)}>
                  {n} months
                </button>
              ))}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={i.monthly.slice(-months)}>
              <CartesianGrid vertical={false} stroke="var(--sa-line)" strokeDasharray="4 5" />
              <XAxis dataKey="month" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => ksh(Number(v))} />
              <Area dataKey="collected" name="Collected" stroke="var(--primary)" strokeWidth={2.5} fill="var(--primary)" fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Businesses by industry" note={`${o.businesses} in total`}>
          <ResponsiveContainer width="100%" height={170}>
            <PieChart>
              <Pie data={slices} dataKey="businesses" nameKey="label" innerRadius={52} outerRadius={74} paddingAngle={3} stroke="none">
                {slices.map((t, n) => <Cell key={t.label} fill={SLICES[n % SLICES.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <ul className="legend">
            {slices.map((t, n) => (
              <li key={t.label}>
                <i style={{ background: SLICES[n % SLICES.length] }} />
                <span className="muted">{t.label}</span>
                <b>{t.businesses}</b>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mid">
        <Panel title="Recently registered businesses" note="The newest five" action={link("View all", "Businesses")}>
          <table>
            <thead><tr><th>Business</th><th>Registered</th><th>Status</th></tr></thead>
            <tbody>
              {recent.map((b) => (
                <tr key={b.id}>
                  <td><button type="button" className="link" onClick={() => onOpen("Businesses", "", b.name)}>{b.name}</button></td>
                  <td className="muted">{date(b.created_at)}</td>
                  <td><span className={`pill ${b.status}`}>{b.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Recent activity" note="From the audit log" action={link("View log", "Audit logs")}>
          {activity.length === 0 ? <p className="muted">Nothing yet.</p> : null}
          <ul className="feed">
            {activity.map((a) => (
              <li key={a.id}>
                <b>{a.action.replace(/[._]/g, " ")}</b>
                <span className="muted">{a.user?.name ?? "System"} · {date(a.created_at)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="New businesses" note="Last 6 months">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={i.monthly}>
            <CartesianGrid vertical={false} stroke="var(--sa-line)" strokeDasharray="4 5" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
            <Tooltip />
            <Bar dataKey="businesses" name="Businesses" fill="var(--primary)" radius={4} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
    </>
  );
}
