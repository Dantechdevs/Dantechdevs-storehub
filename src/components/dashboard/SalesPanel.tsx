import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApiSubmit } from "@/hooks/use-api-submit";
import {
  api,
  customerService,
  inventoryService,
  orderService,
  type Customer,
  type Location,
  type Order,
  type Product,
  type StockLevel,
} from "@/lib/api";

const card = "rounded-xl border bg-card p-5 shadow-card space-y-3";
const select = "h-10 w-full rounded-md border bg-background px-3 text-sm";

export function SalesPanel({
  products,
  orders,
  onChange,
}: {
  products: Product[];
  orders: Order[];
  onChange: () => Promise<unknown>;
}) {
  const { state, submit, isSubmitting } = useApiSubmit();
  const [locations, setLocations] = useState<Location[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stock, setStock] = useState<StockLevel[]>([]);
  const [f, setF] = useState({
    location: "", product: "", received: "", shop: "", name: "", phone: "",
    customer: "", item: "", quantity: "1",
  });
  // One key per checkout: a retry of the same sale cannot create a second order.
  const [orderKey, setOrderKey] = useState(() => crypto.randomUUID());

  const set = (key: keyof typeof f, value: string) => {
    setF((old) => ({ ...old, [key]: value }));
    if (["location", "customer", "item", "quantity"].includes(key)) setOrderKey(crypto.randomUUID());
  };

  const load = useCallback(async () => {
    try {
      const [l, c, s] = await Promise.all([
        inventoryService.locations(),
        customerService.list(),
        inventoryService.list(),
      ]);
      setLocations(l.data);
      setCustomers(c.data);
      setStock(s.data);
    } catch {
      // The dashboard shows connection errors.
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const location = f.location || String(locations[0]?.id ?? "");

  async function run(event: FormEvent | null, call: () => Promise<unknown>, message: string) {
    event?.preventDefault();
    const done = await submit(async () => {
      await call();
      return true;
    }, message);
    if (done) await Promise.all([load(), onChange()]);
    return done;
  }

  const options = (rows: { id: number | string; name: string }[], empty: string) => (
    <>
      <option value="">{empty}</option>
      {rows.map((r) => (
        <option key={r.id} value={r.id}>{r.name}</option>
      ))}
    </>
  );
  const field = (key: keyof typeof f, label: string, props: Record<string, string> = {}) => (
    <Input aria-label={label} placeholder={label} required value={f[key]} {...props}
      onChange={(e) => set(key, e.target.value)} />
  );
  const save = (label: ReactNode) => (
    <Button type="submit" variant="gradient" className="w-full" disabled={isSubmitting}>{label}</Button>
  );

  return (
    <div className="space-y-4">
      <FormNotice state={state} />

      {locations.length === 0 ? (
        <form className={card}
          onSubmit={(e) => run(e, () => inventoryService.createLocation(f.shop), "Location saved.")}>
          <h2 className="font-semibold">First, name your shop or store room</h2>
          {field("shop", "Location name")}
          {save("Save location")}
        </form>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <form className={card}
          onSubmit={(e) => run(e, () => inventoryService.receive({
            location_id: Number(location), product_id: Number(f.product), quantity: Number(f.received),
          }), "Stock received.")}>
          <h2 className="font-semibold">Receive stock</h2>
          <select aria-label="Location" className={select} required value={location}
            onChange={(e) => set("location", e.target.value)}>
            {options(locations, "Location")}
          </select>
          <select aria-label="Product to receive" className={select} required value={f.product}
            onChange={(e) => set("product", e.target.value)}>
            {options(products, "Product")}
          </select>
          {field("received", "Quantity", { type: "number", min: "1" })}
          {save("Receive")}
        </form>

        <form className={card}
          onSubmit={(e) => run(e, () => api.post("customers", { name: f.name, phone: f.phone }),
            "Customer saved.")}>
          <h2 className="font-semibold">Add customer</h2>
          {field("name", "Name")}
          {field("phone", "Phone, e.g. 0712345678", { type: "tel" })}
          {save("Save customer")}
        </form>

        <form className={card}
          onSubmit={async (e) => {
            const done = await run(e, () => orderService.create({
              location_id: Number(location),
              ...(f.customer ? { customer_id: Number(f.customer) } : {}),
              items: [{ product_id: Number(f.item), quantity: Number(f.quantity) }],
            }, orderKey), "Order recorded.");
            if (done) setOrderKey(crypto.randomUUID());
          }}>
          <h2 className="font-semibold">Record a sale</h2>
          <select aria-label="Customer" className={select} value={f.customer}
            onChange={(e) => set("customer", e.target.value)}>
            {options(customers, "Walk-in customer")}
          </select>
          <select aria-label="Product to sell" className={select} required value={f.item}
            onChange={(e) => set("item", e.target.value)}>
            {options(products, "Product")}
          </select>
          {field("quantity", "Quantity", { type: "number", min: "1" })}
          {save("Record order")}
        </form>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-semibold">Stock</h2>
          {stock.length === 0 ? <p className="text-muted-foreground">No stock received yet.</p> : null}
          {stock.map((s) => (
            <p key={s.id} className="flex justify-between border-t py-2 text-sm">
              <span>
                {products.find((p) => p.id === s.product_id)?.name ?? `Product ${s.product_id}`}
                {" · "}
                {locations.find((l) => l.id === s.location_id)?.name}
              </span>
              <strong>{s.quantity}</strong>
            </p>
          ))}
        </section>
        <section className={card}>
          <h2 className="font-semibold">Pending orders</h2>
          {orders.filter((o) => o.status === "pending").map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-2 border-t py-2 text-sm">
              <span>{o.order_number} · {o.total}</span>
              <span className="flex gap-2">
                <Button size="sm" disabled={isSubmitting}
                  onClick={() => run(null, () => orderService.complete(o.id), "Order completed.")}>
                  Complete
                </Button>
                <Button size="sm" variant="outline" disabled={isSubmitting}
                  onClick={() => run(null, () => orderService.cancel(o.id), "Order cancelled, stock returned.")}>
                  Cancel
                </Button>
              </span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
