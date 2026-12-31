import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Blocks, Building2, CreditCard, FileText, LayoutDashboard, LifeBuoy, LogOut, Megaphone, Menu, Receipt, Settings as Cog, Shapes, Smartphone, Users as People } from "lucide-react";

import "@/components/superadmin/superadmin.css";
import { AuditLogs, Businesses, Industries, Payments, Plans, Settings, Transactions, Users } from "@/components/superadmin/panels";
import { Overview } from "@/components/superadmin/Overview";
import { Announcements, Modules, Support } from "@/components/superadmin/help";
import { ApiError, authService, describeApiError, getAuthToken, superAdminService } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/superadmin/dashboard")({
  head: () => ({ meta: pageMeta("Super Admin", "StoreHub platform management.") }),
  component: SuperAdminPage,
});

const groups = [
  ["Platform", [["Overview", LayoutDashboard, Overview], ["Businesses", Building2, Businesses], ["Industries", Shapes, Industries], ["Platform users", People, Users]]],
  ["Billing", [["Subscription plans", CreditCard, Plans], ["Subscription payments", Receipt, Payments], ["M-Pesa transactions", Smartphone, Transactions]]],
  ["System", [["Dashboard modules", Blocks, Modules], ["Support", LifeBuoy, Support], ["Announcements", Megaphone, Announcements], ["Audit logs", FileText, AuditLogs], ["Settings", Cog, Settings]]],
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

  // Overview takes a prop, so it is rendered separately below.
  const Panel = tabs.find(([name]) => name === tab)![2] as () => React.JSX.Element;

  const go = (name: string, only = "", find = "") => (setTab(name), setOpen(false), setSent(find), setStatus(only));

  return (
    <div className={`sa admin ${slim ? "slim" : ""} ${open ? "open" : ""}`}>
      <aside>
        <div className="brand">{slim ? "SH" : "Dantechdevs StoreHub"}</div>
        <div className="workspace">Platform workspace<span>Super Admin</span></div>
        {groups.map(([group, items]) => (
          <div key={group} className="flex flex-col gap-1">
            <h4>{group}</h4>
            {items.map(([name, Icon]) => (
              <button key={name} title={name} className={`nav ${tab === name ? "on" : ""}`} onClick={() => go(name)}>
                <Icon size={18} /> <span>{name}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>
      <div className="min-w-0">
        <header className="topbar">
          <button aria-label="Toggle menu" onClick={() => (window.innerWidth <= 760 ? setOpen(!open) : setSlim(!slim))}><Menu /></button>
          <form className="min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); setSent(query); setStatus(""); setTab("Businesses"); }}>
            <input className="search w-full" aria-label="Find a business" placeholder="Find a business and press Enter"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </form>
          <span className="avatar" aria-hidden="true">SA</span>
          <strong className="hidden sm:inline">Super Admin</strong>
          <button aria-label="Log out" title="Log out" onClick={() => void logOut()}><LogOut size={20} /></button>
        </header>
        <main>
          <h1>{tab}</h1>
          {error ? <p role="alert" className="suspended">{error}</p> : null}
          {allowed ? (
            tab === "Overview" ? <Overview onOpen={go} />
              : tab === "Businesses" ? <Businesses key={`${sent}|${status}`} query={sent} initialStatus={status} />
              : <Panel />
          ) : null}
        </main>
      </div>
    </div>
  );
}
