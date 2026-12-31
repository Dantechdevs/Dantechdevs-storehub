import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, Blocks, Building2, ChartNoAxesCombined, ChevronRight, CreditCard, Globe2, Layers3, LayoutDashboard, LifeBuoy, LogOut, Megaphone, Menu, ScrollText, Search, Settings as Cog, Shapes, ShieldCheck, Smartphone, Users as People } from "lucide-react";

import { Logo, LogoMark } from "@/components/brand/Logo";
import "@/components/superadmin/superadmin.css";
import { AuditLogs, Businesses, Industries, Payments, Plans, Reports, Settings, Transactions, Users } from "@/components/superadmin/panels";
import { Overview } from "@/components/superadmin/Overview";
import { Announcements, Modules, Support } from "@/components/superadmin/help";
import { ApiError, authService, describeApiError, getAuthToken, superAdminService } from "@/lib/api";
import { platformService } from "@/lib/api/services/superadmin-platform";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/superadmin/dashboard")({
  head: () => ({ meta: pageMeta("Super Admin", "StoreHub platform management.") }),
  component: SuperAdminPage,
});

// name, icon, page, line shown under the page title
const groups = [
  ["Workspace", [
    ["Overview", LayoutDashboard, null, ""],
    ["Businesses", Building2, null, "Manage the businesses that make up the StoreHub ecosystem."],
    ["Industry categories", Shapes, Industries, "The right workspace for every kind of business."],
    ["Dashboard modules", Blocks, Modules, "Choose which capabilities are available across your platform."],
  ]],
  ["Billing", [
    ["Subscription plans", Layers3, Plans, "Flexible packages for businesses at every stage of growth."],
    ["Subscription payments", CreditCard, Payments, "StoreHub subscription billing, separate from customer checkout payments."],
    ["M-Pesa transactions", Smartphone, Transactions, "Shoppers’ M-Pesa payments to businesses."],
  ]],
  ["Platform", [
    ["Platform users", People, Users, "A shared view of platform members and their roles."],
    ["Customer support", LifeBuoy, Support, "Keep your businesses supported and moving forward."],
    ["Reports & analytics", ChartNoAxesCombined, Reports, "Understand platform growth and subscription revenue."],
    ["Announcements", Megaphone, Announcements, "Prepare updates for your business community."],
    ["Audit logs", ScrollText, AuditLogs, "Review platform activity and administrative actions."],
    ["System settings", Cog, Settings, "Billing rules and platform configuration."],
  ]],
] as const;
const tabs = groups.flatMap(([, items]) => [...items]);

function SuperAdminPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<string>("Overview");
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [slim, setSlim] = useState(false);
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState("");
  const [status, setStatus] = useState("");

  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (allowed) platformService.businesses(1, "", "pending").then((r) => setPending(r.meta.total)).catch(() => undefined);
  }, [allowed, tab]);

  // The API enforces access; this only sends other people to the right page.
  useEffect(() => {
    if (getAuthToken() === null) return void navigate({ to: "/login" });
    superAdminService.overview().then(() => setAllowed(true)).catch((e) => {
      if (e instanceof ApiError && e.status === 401) return void navigate({ to: "/login" });
      if (e instanceof ApiError && e.status === 403) return void navigate({ to: "/dashboard" });
      setError(describeApiError(e));
    });
  }, [navigate]);

  async function logOut() {
    try {
      await authService.logout();
    } finally {
      await navigate({ to: "/login" });
    }
  }

  const [, PageIcon, page, about] = tabs.find(([name]) => name === tab)!;
  // Overview and Businesses take props, so they are rendered separately below.
  const Panel = page as (() => React.JSX.Element) | null;

  const go = (name: string, only = "", find = "") => (setTab(name), setOpen(false), setSent(find), setStatus(only));

  return (
    <div className={`sa admin ${slim ? "slim" : ""} ${open ? "open" : ""}`}>
      <aside>
        <div className="brand">{slim ? <LogoMark /> : <Logo tone="light" />}</div>
        <div className="workspace"><ShieldCheck size={20} /><div>Platform workspace<span>Super Admin</span></div></div>
        {groups.map(([group, items]) => (
          <div key={group} className="flex flex-col gap-1">
            <h4>{group}</h4>
            {items.map(([name, Icon]) => (
              <button key={name} title={name} className={`nav ${tab === name ? "on" : ""}`} onClick={() => go(name)}>
                <Icon size={18} /> <span>{name}</span>
                {name === "Businesses" && pending > 0 ? <span className="count">{pending}</span> : null}
              </button>
            ))}
          </div>
        ))}
        <div className="motto"><Globe2 size={20} /><b>One Platform. Every Business.</b>Built for Kenya. Ready for Africa.</div>
      </aside>
      <div className="min-w-0">
        <header className="topbar">
          <button aria-label="Toggle menu" onClick={() => (window.innerWidth <= 760 ? setOpen(!open) : setSlim(!slim))}><Menu size={20} /></button>
          <div className="crumbs"><ShieldCheck size={16} />Super Admin<ChevronRight size={14} /><b>{tab}</b></div>
          <form className="find" onSubmit={(e) => { e.preventDefault(); setSent(query); setStatus(""); setTab("Businesses"); }}>
            <Search size={16} />
            <input aria-label="Search businesses" placeholder="Search businesses…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </form>
          <button className="bell" aria-label={`${pending} businesses waiting for approval`} title={`${pending} waiting for approval`} onClick={() => go("Businesses", "pending")}>
            <Bell size={20} />{pending > 0 ? <i /> : null}
          </button>
          <span className="avatar" aria-hidden="true">SA</span>
          <span className="who">Super Admin<small>Platform administrator</small></span>
          <button aria-label="Log out" title="Log out" onClick={() => void logOut()}><LogOut size={18} /></button>
        </header>
        <main>
          {tab === "Overview" ? (
            <div><h1>Platform overview</h1><p className="muted note">Here’s what’s happening across StoreHub.</p></div>
          ) : (
            <div className="page-head">
              <span><PageIcon size={20} /></span>
              <div><h1>{tab}</h1><p className="muted note">{about}</p></div>
            </div>
          )}
          {error ? <p role="alert" className="suspended">{error}</p> : null}
          {allowed ? (
            tab === "Overview" ? <Overview onOpen={go} />
              : tab === "Businesses" ? <Businesses key={`${sent}|${status}`} query={sent} initialStatus={status} />
              : Panel ? <Panel />
              : null
          ) : null}
        </main>
      </div>
    </div>
  );
}
