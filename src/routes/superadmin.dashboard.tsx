import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, CreditCard, FileText, LayoutDashboard, LogOut, Receipt } from "lucide-react";

import "@/components/superadmin/superadmin.css";
import { AuditLogs, Businesses, Overview, Payments, Plans } from "@/components/superadmin/panels";
import { ApiError, authService, describeApiError, getAuthToken, superAdminService } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/superadmin/dashboard")({
  head: () => ({ meta: pageMeta("Super Admin", "StoreHub platform management.") }),
  component: SuperAdminPage,
});

const tabs = [
  ["Overview", LayoutDashboard, Overview],
  ["Businesses", Building2, Businesses],
  ["Subscription plans", CreditCard, Plans],
  ["Subscription payments", Receipt, Payments],
  ["Audit logs", FileText, AuditLogs],
] as const;

function SuperAdminPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<string>("Overview");
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState("");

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

  const Panel = tabs.find(([name]) => name === tab)![2];

  return (
    <div className="sa">
      <aside>
        <div className="brand">Dantechdevs StoreHub</div>
        {tabs.map(([name, Icon]) => (
          <button key={name} className={`nav ${tab === name ? "on" : ""}`} onClick={() => setTab(name)}>
            <Icon size={18} /> {name}
          </button>
        ))}
        <button className="nav mt-auto" onClick={() => void logOut()}><LogOut size={18} /> Log out</button>
      </aside>
      <main>
        <div className="row">
          <h1>{tab}</h1>
          {/* The sidebar is hidden on phones, so these take its place. */}
          <div className="row md:hidden">
            <select aria-label="Section" value={tab} onChange={(e) => setTab(e.target.value)}>
              {tabs.map(([name]) => <option key={name}>{name}</option>)}
            </select>
            <button onClick={() => void logOut()}>Log out</button>
          </div>
        </div>
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        {allowed ? <Panel /> : null}
      </main>
    </div>
  );
}
