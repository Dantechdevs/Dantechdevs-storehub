import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import { Bell, Bot, Building2, CircleCheck, Coins, Cpu, FileText, Hourglass, LogOut, Pause, ShoppingCart } from "lucide-react";
import { Area, AreaChart, Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import "@/components/superadmin/superadmin.css";
import { growth, plans, trend } from "@/data/superadmin-sample";
import {
  ApiError,
  authService,
  describeApiError,
  getAuthToken,
  superAdminService,
  type Paginated,
  type PlatformBusiness,
  type PlatformOverview,
} from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/superadmin/dashboard")({
  head: () => ({ meta: pageMeta("Super Admin", "StoreHub platform management.") }),
  component: SuperAdminPage,
});

function SuperAdminPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [list, setList] = useState<Paginated<PlatformBusiness> | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    if (getAuthToken() === null) return navigate({ to: "/login" });
    try {
      const [o, b] = await Promise.all([superAdminService.overview(), superAdminService.businesses(page)]);
      setOverview(o.data);
      setList(b);
      setError("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return navigate({ to: "/login" });
      if (e instanceof ApiError && e.status === 403) return navigate({ to: "/dashboard" });
      setError(describeApiError(e));
    }
  }, [navigate, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(b: PlatformBusiness) {
    const next = b.status === "active" ? "suspended" : "active";
    try {
      await superAdminService.setStatus(b.id, next);
      await load();
    } catch (e) {
      setError(describeApiError(e));
    }
  }

  async function logOut() {
    try {
      await authService.logout();
    } finally {
      await navigate({ to: "/login" });
    }
  }

  const soon = (name: string) => setNotice(`${name} isn’t built yet.`);
  const rows = (list?.data ?? []).filter((b) => b.name.toLowerCase().includes(search.toLowerCase()));
  const real = (n: number | undefined) => (n === undefined ? "…" : n.toLocaleString());
  const stats = [
    ["Total businesses", real(overview?.businesses), Building2, "blue", false],
    ["Active businesses", real(overview?.active), CircleCheck, "green", false],
    ["Trial accounts", "48", Hourglass, "violet", true],
    ["Suspended accounts", real(overview?.suspended), Pause, "red", false],
    ["Monthly recurring revenue", "KSh 2,845,600", Coins, "green", true],
    ["Total orders", real(overview?.orders), ShoppingCart, "violet", false],
    ["Outstanding balances", "KSh 420,000", FileText, "orange", true],
    ["AI usage", "245K", Cpu, "teal", true],
  ] as const;
  const menu: [string, string[]][] = [
    ["Platform management", ["Businesses", "Pending approvals", "Subscriptions", "Payments", "Platform revenue", "AI usage"]],
    ["User management", ["Users", "Roles & permissions", "Audit logs"]],
    ["System settings", ["Countries", "Currencies", "Payment gateways", "Settings"]],
  ];
  const sample = <span className="tag">Sample data</span>;

  return (
    <div className="sa">
      <aside>
        <div className="brand">Dantechdevs StoreHub</div>
        <button className="nav on">Dashboard</button>
        {menu.map(([group, items]) => (
          <div key={group} className="flex flex-col">
            <h4>{group}</h4>
            {items.map((item) => (
              <button key={item} className="nav" onClick={() => (item === "Businesses" ? document.getElementById("businesses")?.scrollIntoView() : soon(item))}>
                {item}
              </button>
            ))}
          </div>
        ))}
        <button className="nav mt-auto" onClick={() => void logOut()}><LogOut size={18} /> Log out</button>
      </aside>
      <main>
        <div className="row">
          <input className="search" aria-label="Search businesses" placeholder="Search businesses on this page" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="row">
            <button aria-label="Notifications" onClick={() => soon("Notifications")}><Bell /></button>
            <strong>Super Admin</strong>
            <button className="md:hidden" onClick={() => void logOut()}>Log out</button>
          </div>
        </div>
        <div>
          <h1>Welcome back, Super Admin!</h1>
          <p className="muted">Here’s what’s happening across the StoreHub platform today.</p>
        </div>
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        {notice ? <p role="status" className="card">{notice}</p> : null}
        <div className="stats">
          {stats.map(([label, value, Icon, color, isSample]) => (
            <div key={label} className="stat" style={{ "--c": `var(--sa-${color})` } as React.CSSProperties}>
              <span className="icon"><Icon size={24} /></span>
              <div>{label}<strong>{value}</strong>{isSample ? sample : null}</div>
            </div>
          ))}
        </div>
        <div className="mid">
          <section className="card">
            <h2>Platform growth overview {sample}</h2>
            <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={growth}>
                <CartesianGrid vertical={false} stroke="var(--sa-line)" />
                <XAxis dataKey="month" /><YAxis /><Tooltip />
                <Bar dataKey="businesses" name="Businesses" fill="var(--sa-blue)" radius={3} />
                <Line dataKey="revenue" name="Revenue index" stroke="var(--sa-violet)" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </section>
          <section className="card">
            <h2>Subscription distribution {sample}</h2>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={plans} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85}>
                  {plans.map((p) => <Cell key={p.name} fill={p.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            {plans.map((p) => <p key={p.name} className="row"><span style={{ color: p.color }}>● {p.name}</span>{p.value}%</p>)}
          </section>
        </div>
        <div className="low">
          <section className="card" id="businesses">
            <h2>Recent business registrations</h2>
            <table>
              <thead><tr><th>Business</th><th>Status</th><th>Registered</th><th>Action</th></tr></thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.id}>
                    <td>{b.name}</td>
                    <td className={b.status}>{b.status}</td>
                    <td>{new Date(b.created_at).toLocaleDateString("en-KE")}</td>
                    <td><button onClick={() => void toggle(b)}>{b.status === "active" ? "Suspend" : "Reactivate"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list && rows.length === 0 ? <p className="muted">No businesses found.</p> : null}
            {list && list.meta.last_page > 1 ? (
              <div className="row">
                <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                <button disabled={page >= list.meta.last_page} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            ) : null}
          </section>
          <section className="card">
            <h2>Platform revenue trend (KSh millions) {sample}</h2>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={trend}>
                <XAxis dataKey="week" /><YAxis width={28} /><Tooltip />
                <Area dataKey="last" name="Last month" stroke="var(--sa-violet)" fill="none" strokeDasharray="4 4" />
                <Area dataKey="now" name="This month" stroke="var(--sa-blue)" fill="var(--sa-blue)" fillOpacity={0.12} />
              </AreaChart>
            </ResponsiveContainer>
          </section>
          <section className="ai">
            <Bot size={56} />
            <strong>AI Business Assistant</strong>
            <p>Get insights, automate tasks and grow your business with AI.</p>
            <button onClick={() => soon("AI chat")}>Start chat</button>
          </section>
        </div>
      </main>
    </div>
  );
}
