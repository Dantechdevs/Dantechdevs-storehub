import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Armchair, BarChart3, Bot, Boxes, CalendarDays, ChefHat, Coins, CreditCard, FileText, LayoutDashboard, LogOut, Megaphone, Package, Receipt, Settings, ShoppingBag, ShoppingCart, ShieldCheck, ClipboardList, Store, Truck, UserCog, Users } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AiPanel } from "@/components/dashboard/AiPanel";
import { Customers, Orders, Products, Stock } from "@/components/dashboard/Manage";
import { Pos } from "@/components/dashboard/Pos";
import { Kitchen, Tables } from "@/components/dashboard/Restaurant";
import { Serials } from "@/components/dashboard/Serials";
import { Prescriptions } from "@/components/dashboard/Prescriptions";
import { Appointments } from "@/components/dashboard/Salon";
import { Home } from "@/components/dashboard/Home";
import { AnnouncementBanner, SupportPanel } from "@/components/dashboard/Help";
import { IndustryHub } from "@/components/dashboard/IndustryHub";
import { MyStorePanel } from "@/components/dashboard/MyStorePanel";
import { SalesPanel } from "@/components/dashboard/SalesPanel";
import { MarketingPanel } from "@/components/dashboard/MarketingPanel";
import { SubscriptionPanel } from "@/components/dashboard/SubscriptionPanel";
import { ReportsPanel } from "@/components/dashboard/ReportsPanel";
import { Invoices } from "@/components/dashboard/Invoices";
import { Suppliers } from "@/components/dashboard/Suppliers";
import { TeamPanel } from "@/components/dashboard/TeamPanel";
import { SettingsPanel } from "@/components/dashboard/SettingsPanel";
import { PaymentsPanel } from "@/components/dashboard/PaymentsPanel";
import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApiSubmit } from "@/hooks/use-api-submit";
import {
  ApiError,
  authService,
  customerService,
  describeApiError,
  getAuthToken,
  inventoryService,
  orderService,
  productService,
  storefrontService,
  type MyStore,
  setAuthToken,
  type Order,
  type Product,
} from "@/lib/api";
import { pageMeta } from "@/lib/seo";
import "@/components/superadmin/superadmin.css";
import "@/components/dashboard/dashboard.css";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: pageMeta("Dashboard", "Your StoreHub business dashboard.") }),
  component: DashboardPage,
});

interface Overview {
  products: Product[];
  orders: Order[];
  month: Order[];
  partial: boolean;
  low: { id: number | string; product_id: number | string; quantity: number }[];
  totals: [string, number][];
}

function DashboardPage() {
  const navigate = useNavigate();
  const { state, submit, isSubmitting } = useApiSubmit();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", sku: "", selling_price: "" });

  const load = useCallback(async () => {
    if (getAuthToken() === null) return navigate({ to: "/login" });
    try {
      // Ask what this person may do first, so nothing they cannot see is requested.
      const mine = (await storefrontService.mine()).data;
      setStore(mine);
      const may = (p: string) => mine.permissions.includes(p);
      const none = { data: [], meta: { total: 0, last_page: 1 } };
      const [products, orders, customers, low] = await Promise.all([
        productService.list({ per_page: 100 }),
        may("orders.view") ? orderService.list() : (none as unknown as Awaited<ReturnType<typeof orderService.list>>),
        may("customers.view") ? customerService.list() : (none as unknown as Awaited<ReturnType<typeof customerService.list>>),
        may("stock.view") ? inventoryService.lowStock() : (none as unknown as Awaited<ReturnType<typeof inventoryService.lowStock>>),
      ]);
      // Orders arrive newest first: page back to the start of the month, at most 5 pages.
      const start = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      const month = [...orders.data];
      let pageNo = 1;
      const older = () => new Date(month.at(-1)?.created_at ?? 0) < start;
      while (pageNo < Math.min(orders.meta.last_page, 5) && !older()) {
        month.push(...(await orderService.list({ page: ++pageNo })).data);
      }
      setError("");
      setData({
        month: month.filter((o) => new Date(o.created_at) >= start),
        partial: pageNo < orders.meta.last_page && !older(),
        low: low.data,
        products: products.data,
        orders: orders.data,
        totals: [
          ["Products", products.meta.total],
          ["Orders", orders.meta.total],
          ["Customers", customers.meta.total],
          ["Low stock", low.meta.total],
        ],
      });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setAuthToken(null);
        return navigate({ to: "/login" });
      }
      setError(describeApiError(e));
    }
  }, [navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addProduct(event: FormEvent) {
    event.preventDefault();
    const saved = await submit(() => productService.create(form), "Product saved.");
    if (saved) {
      setForm({ name: "", sku: "", selling_price: "" });
      await load();
    }
  }

  async function logOut() {
    try {
      await authService.logout();
    } finally {
      await navigate({ to: "/login" });
    }
  }

  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"home" | "store" | "team" | "marketing" | "subscription" | "reports" | "settings" | "ai" | "products" | "orders" | "customers" | "inventory" | "pos" | "support" | "suppliers" | "invoices" | "tables" | "kitchen" | "appointments" | "warranty" | "prescriptions">("home");
  const [store, setStore] = useState<MyStore | null>(null);
  const can = (p: string) => store?.permissions.includes(p) ?? false;
  const storeUrl = store ? `${window.location.origin}/store/${store.slug}` : "";
  const jump = (id: string) => {
    setView("home");
    // Wait for the dashboard to draw before scrolling to a section on it.
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 50);
  };
  const soon = (name: string) => setNotice(`${name} isn’t built yet.`);
  const paid = (data?.month ?? []).filter((o) => o.payment_status === "paid" && o.status !== "cancelled");
  const sum = (list: Order[]) => list.reduce((t, o) => t + Number(o.total), 0);
  const money = (n: number) => `KSh ${n.toLocaleString("en-KE")}${data?.partial ? "+" : ""}`;
  const today = paid.filter((o) => new Date(o.created_at).toDateString() === new Date().toDateString());
  const weeks = [1, 2, 3, 4, 5].map((w) => ({
    week: `Week ${w}`,
    sales: sum(paid.filter((o) => Math.ceil(new Date(o.created_at).getDate() / 7) === w)),
  }));
  const total = (name: string) => data?.totals.find(([l]) => l === name)?.[1].toLocaleString() ?? "…";
  const nameOf = (id: number | string) => data?.products.find((p) => p.id === id)?.name ?? `Product #${id}`;
  const stats = [
    ["Today’s sales", data ? money(sum(today)) : "…", ShoppingCart, "blue"],
    ["Monthly sales", data ? money(sum(paid)) : "…", ShoppingBag, "green"],
    ["Total orders", total("Orders"), Coins, "violet"],
    ["Total customers", total("Customers"), Users, "teal"],
  ] as const;
  // Each menu entry and the permission it needs ("" means everyone).
  const needs: Record<string, string> = {
    POS: "sales.manage", "My store": "", Products: "catalog.manage", Orders: "orders.view", Customers: "customers.view",
    Inventory: "stock.view", Suppliers: "costs.view", Invoices: "orders.view", Tables: "orders.view", Kitchen: "orders.view", Appointments: "orders.view", Warranty: "sales.manage", Prescriptions: "sales.manage", Marketing: "marketing.manage", "AI tools": "ai.use", Reports: "reports.view",
    Team: "team.manage", Subscription: "billing.view", Settings: "settings.manage",
  };
  const menu: [string, string?][] = [
    ["POS"], ["My store"], ["Products", "tools"], ["Orders", "orders"], ["Tables"], ["Kitchen"], ["Appointments"], ["Warranty"], ["Prescriptions"], ["Invoices"], ["Customers", "tools"], ["Inventory", "tools"], ["Suppliers"],
    ["Marketing"], ["AI tools"], ["Reports"], ["Team"], ["Subscription"], ["Settings"], ["Support"],
  ];
  const icons: Record<string, typeof Users> = {
    POS: ShoppingCart, "My store": Store, Products: Package, Orders: Receipt, Customers: Users, Inventory: Boxes, Suppliers: Truck, Invoices: FileText, Tables: Armchair, Kitchen: ChefHat, Appointments: CalendarDays, Warranty: ShieldCheck, Prescriptions: ClipboardList, Marketing: Megaphone,
    "AI tools": Bot, Reports: BarChart3, Team: UserCog, Subscription: CreditCard, Settings,
  };
  const storeCard = <MyStorePanel store={store} url={storeUrl} onSettings={can("settings.manage") ? () => setView("settings") : undefined} />;
  return (
    <div className="sa dash">
      <aside>
        <div className="brand">Dantechdevs StoreHub</div>
        <button className={`nav ${view === "home" ? "on" : ""}`} onClick={() => setView("home")}><LayoutDashboard /> Dashboard</button>
        {menu
          .filter(([label]) => (!needs[label] || can(needs[label])) && (!["Tables", "Kitchen"].includes(label) || store?.shop_type === "restaurant") && (label !== "Appointments" || store?.shop_type === "salon") && (label !== "Warranty" || store?.shop_type === "electronics") && (label !== "Prescriptions" || store?.shop_type === "pharmacy"))
          .map(([label, target]) => (
          <button
            key={label}
            className={`nav ${(label === "My store" && view === "store") || label.toLowerCase() === view || (label === "AI tools" && view === "ai") || (label === "Team" && view === "team") || (label === "Marketing" && view === "marketing") || (label === "Subscription" && view === "subscription") || (label === "Reports" && view === "reports") || (label === "Settings" && view === "settings") ? "on" : ""}`}
            onClick={() => (setNotice(""), label === "My store" ? setView("store") : ["POS", "Products", "Orders", "Customers", "Inventory", "Suppliers", "Invoices", "Tables", "Kitchen", "Appointments", "Warranty", "Prescriptions"].includes(label) ? setView(label.toLowerCase() as typeof view) : label === "AI tools" ? setView("ai") : label === "Team" ? setView("team") : label === "Marketing" ? setView("marketing") : label === "Subscription" ? setView("subscription") : label === "Reports" ? setView("reports") : label === "Settings" ? setView("settings") : label === "Support" ? setView("support") : target ? jump(target) : soon(label))}
          >
            {(() => { const Icon = icons[label] ?? Package; return <Icon />; })()}
            {label}
            {label === "Orders" && data?.orders.some((o) => o.status === "pending") ? (
              <span className="tag" style={{ marginLeft: "auto" }}>{data.orders.filter((o) => o.status === "pending").length}</span>
            ) : null}
          </button>
        ))}
        <button className="nav mt-auto" onClick={() => void logOut()}><LogOut size={18} /> Log out</button>
      </aside>
      <main>
        <div className="row">
          <div>
            <h1>Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}</h1>
            <p className="muted">{store ? `${store.name} · ` : ""}{new Date().toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long" })}</p>
          </div>
          <button className="md:hidden" onClick={() => void logOut()}>Log out</button>
        </div>
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        {notice ? <p role="status" className="card">{notice}</p> : null}
        {store?.status === "pending" ? <p role="status" className="card">Your business is awaiting approval. You can set up products now; your online store goes public once approved.</p> : null}
        {view === "home" ? <AnnouncementBanner /> : null}
        {view === "support" ? <SupportPanel /> : view === "products" ? (
          <Products storeUrl={storeUrl} canSetUp={can("settings.manage")} />
        ) : view === "pos" ? (
          <Pos onDone={load} restaurant={store?.shop_type === "restaurant"} />
        ) : view === "orders" ? (
          <Orders canSell={can("sales.manage")}>{data && can("sales.manage") ? <SalesPanel products={data.products} orders={data.orders} onChange={load} /> : null}</Orders>
        ) : view === "customers" ? (
          <Customers canSell={can("sales.manage")} />
        ) : view === "inventory" ? (
          <Stock canEdit={can("stock.manage")} />
        ) : view === "ai" ? (
          <AiPanel />
        ) : view === "settings" ? (
          <>
            {can("payments.account") ? <PaymentsPanel /> : null}
            <SettingsPanel />
          </>
        ) : view === "invoices" ? (
          <Invoices canSell={can("sales.manage")} canSetPrices={can("costs.view")} />
        ) : view === "tables" ? (
          <Tables canManage={can("settings.manage")} canSell={can("sales.manage")} onChange={load} />
        ) : view === "kitchen" ? (
          <Kitchen canWork={can("sales.manage")} />
        ) : view === "warranty" ? (
          <Serials canManage={can("settings.manage")} />
        ) : view === "prescriptions" ? (
          <Prescriptions canManage={can("catalog.manage")} />
        ) : view === "appointments" ? (
          <Appointments canManage={can("settings.manage")} canSell={can("sales.manage")} />
        ) : view === "suppliers" ? (
          <Suppliers canEdit={can("stock.manage")} />
        ) : view === "team" ? (
          <TeamPanel />
        ) : view === "reports" ? (
          <ReportsPanel />
        ) : view === "subscription" ? (
          <SubscriptionPanel />
        ) : view === "marketing" ? (
          <MarketingPanel storeUrl={storeUrl} />
        ) : view === "store" ? (
          storeCard
        ) : (
          <><IndustryHub /><Home can={can} orders={data?.orders ?? []} products={data?.products ?? []} low={data?.low ?? []} go={setView} /></>
        )}
      </main>
    </div>
  );
}
