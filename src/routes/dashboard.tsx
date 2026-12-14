import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { SalesPanel } from "@/components/dashboard/SalesPanel";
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
  setAuthToken,
  type Order,
  type Product,
} from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: pageMeta("Dashboard", "Your StoreHub business dashboard.") }),
  component: DashboardPage,
});

interface Overview {
  products: Product[];
  orders: Order[];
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
      setError("");
      setData({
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

  const card = "rounded-xl border bg-card p-5 shadow-card";

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between bg-navy px-6 py-4 text-white">
        <strong className="text-lg">StoreHub</strong>
        <Button variant="secondary" onClick={() => void logOut()}>
          Log out
        </Button>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        {error ? <p role="alert" className="text-destructive">{error}</p> : null}
        {!data && !error ? <p role="status">Loading…</p> : null}
        {data ? (
          <>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {data.totals.map(([label, value]) => (
                <div key={label} className={card}>
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="text-3xl font-bold">{value}</p>
                </div>
              ))}
            </div>

            <form onSubmit={addProduct} className={`${card} grid gap-3 sm:grid-cols-4`}>
              <h2 className="font-semibold sm:col-span-4">Add a product</h2>
              <Input aria-label="Product name" placeholder="Name" required value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input aria-label="SKU" placeholder="SKU" required value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              <Input aria-label="Selling price" placeholder="Price" type="number" min="0" step="0.01" required
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })} />
              <Button type="submit" variant="gradient" disabled={isSubmitting}>
                Save
              </Button>
              <div className="sm:col-span-4">
                <FormNotice state={state} />
              </div>
            </form>

            <SalesPanel products={data.products} orders={data.orders} onChange={load} />

            <div className="grid gap-4 md:grid-cols-2">
              <section className={card}>
                <h2 className="mb-2 font-semibold">Latest products</h2>
                {data.products.length === 0 ? <p className="text-muted-foreground">No products yet.</p> : null}
                {data.products.slice(0, 8).map((p) => (
                  <p key={p.id} className="flex justify-between border-t py-2 text-sm">
                    <span>{p.name}</span>
                    <span>{p.selling_price}</span>
                  </p>
                ))}
              </section>
              <section className={card}>
                <h2 className="mb-2 font-semibold">Latest orders</h2>
                {data.orders.length === 0 ? <p className="text-muted-foreground">No orders yet.</p> : null}
                {data.orders.slice(0, 8).map((o) => (
                  <p key={o.id} className="flex justify-between gap-2 border-t py-2 text-sm">
                    <span>{o.order_number}</span>
                    <span>
                      {o.currency_code} {o.total} · {o.payment_status}
                    </span>
                  </p>
                ))}
              </section>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
