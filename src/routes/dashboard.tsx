import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Bot, CircleCheck, Coins, LogOut, ShoppingBag, ShoppingCart, Users } from "lucide-react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AiPanel } from "@/components/dashboard/AiPanel";
import { Customers, Orders, Products, Stock } from "@/components/dashboard/Manage";
import { QrLink } from "@/components/dashboard/QrLink";
import { SalesPanel } from "@/components/dashboard/SalesPanel";
import { MarketingPanel } from "@/components/dashboard/MarketingPanel";
import { SubscriptionPanel } from "@/components/dashboard/SubscriptionPanel";
import { ReportsPanel } from "@/components/dashboard/ReportsPanel";
import { TeamPanel } from "@/components/dashboard/TeamPanel";
import { SettingsPanel } from "@/components/dashboard/SettingsPanel";
import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApiSubmit } from "@/hooks/use-api-submit";
import {
  ApiError,
  authService,
  canManage,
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
      const [products, orders, customers, low] = await Promise.all([
        productService.list(),
        orderService.list(),
        customerService.list(),
        inventoryService.lowStock(),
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
  const [view, setView] = useState<"home" | "store" | "team" | "marketing" | "subscription" | "reports" | "settings" | "ai" | "products" | "orders" | "customers" | "inventory">("home");
  const [store, setStore] = useState<MyStore | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    storefrontService.mine().then((r) => setStore(r.data)).catch(() => setStore(null));
  }, []);
  const storeUrl = store ? `${window.location.origin}/store/${store.slug}` : "";
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopied(true);
    } catch {
      setNotice("Copy failed. Select the link and copy it by hand.");
    }
  }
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
  const menu: [string, string?][] = [
    ["My store"], ["Products", "tools"], ["Orders", "orders"], ["Customers", "tools"], ["Inventory", "tools"],
    ["Marketing"], ["AI tools"], ["Reports"], ["Team"], ["Subscription"], ["Settings"],
  ];
  const sample = <span className="tag">Sample data</span>;
  const storeCard = (
    <section className="card" id="my-store">
      <h2>My store</h2>
      {store ? (
        <div className="space-y-2">
          <p className="row">
            <span><CircleCheck className="active" style={{ display: "inline" }} /> <strong>{store.name}</strong></span>
            <span className="tag">{store.status}</span>
          </p>
          <QrLink url={storeUrl} title={store.name} file={store.name} />
          <p className="muted">{store.products} products listed · customers see products, prices and stock.</p>
          <p className="row">
            <code>{storeUrl}</code>
            <span className="row">
              <button onClick={() => void copyLink()}>{copied ? "Copied" : "Copy link"}</button>
              <a href={storeUrl} target="_blank" rel="noreferrer"><button>View store</button></a>
            </span>
          </p>
        </div>
      ) : (
        <p className="muted">Store details could not be loaded.</p>
      )}
    </section>
  );
  const methods = [
    { name: "M-Pesa", value: 68, color: "var(--sa-teal)" },
    { name: "Card", value: 18, color: "var(--sa-orange)" },
    { name: "Bank transfer", value: 14, color: "var(--sa-blue)" },
  ];
  const top = [["Ladies fashion dress", "125 sold"], ["Fashion sneakers", "98 sold"], ["Handbag deluxe", "87 sold"]];
  const activity = [8, 11, 14, 13, 17, 20, 19, 24, 27, 30].map((n, i) => ({ i, n }));

  return (
    <div className="sa">
      <aside>
        <div className="brand">Dantechdevs StoreHub</div>
        <button className={`nav ${view === "home" ? "on" : ""}`} onClick={() => setView("home")}>Dashboard</button>
        {menu
          .filter(([label]) => canManage() || !["Marketing", "AI tools", "Reports", "Team", "Subscription", "Settings"].includes(label))
          .map(([label, target]) => (
          <button
            key={label}
            className={`nav ${(label === "My store" && view === "store") || label.toLowerCase() === view || (label === "AI tools" && view === "ai") || (label === "Team" && view === "team") || (label === "Marketing" && view === "marketing") || (label === "Subscription" && view === "subscription") || (label === "Reports" && view === "reports") || (label === "Settings" && view === "settings") ? "on" : ""}`}
            onClick={() => (setNotice(""), label === "My store" ? setView("store") : ["Products", "Orders", "Customers", "Inventory"].includes(label) ? setView(label.toLowerCase() as typeof view) : label === "AI tools" ? setView("ai") : label === "Team" ? setView("team") : label === "Marketing" ? setView("marketing") : label === "Subscription" ? setView("subscription") : label === "Reports" ? setView("reports") : label === "Settings" ? setView("settings") : target ? jump(target) : soon(label))}
          >
            {label}
          </button>
        ))}
        <button className="nav mt-auto" onClick={() => void logOut()}><LogOut size={18} /> Log out</button>
      </aside>
      <main>
        <div className="row">
          <div>
            <h1>Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}! 👋</h1>
            <p className="muted">Grow your business with StoreHub.</p>
          </div>
          <button className="md:hidden" onClick={() => void logOut()}>Log out</button>
        </div>
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        {notice ? <p role="status" className="card">{notice}</p> : null}
        {view === "products" ? (
          <Products storeUrl={storeUrl} />
        ) : view === "orders" ? (
          <Orders>{data ? <SalesPanel products={data.products} orders={data.orders} onChange={load} /> : null}</Orders>
        ) : view === "customers" ? (
          <Customers />
        ) : view === "inventory" ? (
          <Stock />
        ) : view === "ai" ? (
          <AiPanel />
        ) : view === "settings" ? (
          <SettingsPanel />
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
          <>
        <div className="stats">
          {stats.map(([label, value, Icon, color]) => (
            <div key={label} className="stat" style={{ "--c": `var(--sa-${color})` } as React.CSSProperties}>
              <span className="icon"><Icon size={24} /></span>
              <div>{label}<strong>{value}</strong></div>
            </div>
          ))}
        </div>
        <div className="low">
          <section className="card">
            <h2>Sales this month</h2>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={weeks}>
                <XAxis dataKey="week" /><YAxis width={45} /><Tooltip />
                <Bar dataKey="sales" name="Sales (KSh)" fill="var(--sa-blue)" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </section>
          <section className="card" id="orders">
            <h2>Recent orders</h2>
            {data?.orders.slice(0, 5).map((o) => (
              <p key={o.id} className="row">
                <span>{o.order_number}</span>
                <span>{o.currency_code} {o.total}</span>
                <span className="tag">{o.status === "cancelled" ? "cancelled" : o.payment_status}</span>
              </p>
            ))}
            {data && data.orders.length === 0 ? <p className="muted">No orders yet. Record a sale below.</p> : null}
          </section>
          <section className="ai">
            <Bot size={56} />
            <strong>AI Business Assistant</strong>
            <p>Ask me anything about your business.</p>
            {canManage() ? <button onClick={() => setView("ai")}>Start chat</button> : null}
          </section>
        </div>
        <div className="stats">
          <section className="card">
            <h2>Low stock alerts</h2>
            {data?.low.slice(0, 5).map((l) => (
              <p key={l.id} className="row"><span>{nameOf(l.product_id)}</span><span className="suspended">Stock: {l.quantity}</span></p>
            ))}
            {data && data.low.length === 0 ? <p className="muted">Nothing is running low.</p> : null}
          </section>
          <section className="card">
            <h2>Top-selling products {sample}</h2>
            {top.map(([name, sold]) => <p key={name} className="row"><span>{name}</span><span className="muted">{sold}</span></p>)}
          </section>
          <section className="card">
            <h2>Payment methods {sample}</h2>
            <ResponsiveContainer width="100%" height={110}>
              <PieChart>
                <Pie data={methods} dataKey="value" nameKey="name" innerRadius={32} outerRadius={52}>
                  {methods.map((m) => <Cell key={m.name} fill={m.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            {methods.map((m) => <p key={m.name} className="row"><span style={{ color: m.color }}>● {m.name}</span>{m.value}%</p>)}
          </section>
          <section className="card">
            <h2>Customer activity {sample}</h2>
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={activity}><Bar dataKey="n" name="New customers" fill="var(--sa-green)" /><Tooltip /></BarChart>
            </ResponsiveContainer>
          </section>
        </div>
        {data ? (
          <div id="tools" className="space-y-4">
            <form onSubmit={addProduct} className="card grid gap-3 sm:grid-cols-4">
              <h2 className="sm:col-span-4">Add a product</h2>
              <Input aria-label="Product name" placeholder="Name" required value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input aria-label="SKU" placeholder="SKU" required value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              <Input aria-label="Selling price" placeholder="Price" type="number" min="0" step="0.01" required
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })} />
              <Button type="submit" variant="gradient" disabled={isSubmitting}>Save</Button>
              <div className="sm:col-span-4"><FormNotice state={state} /></div>
            </form>
            <SalesPanel products={data.products} orders={data.orders} onChange={load} />
          </div>
        ) : null}
          </>
        )}
      </main>
    </div>
  );
}
