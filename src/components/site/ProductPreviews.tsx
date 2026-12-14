import {
  AlertTriangle,
  Bell,
  Bot,
  Boxes,
  LayoutDashboard,
  Search,
  SendHorizontal,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { SampleBadge } from "./SampleBadge";

/**
 * Product previews drawn in code with sample data. They stand in for
 * screenshots until the real dashboards exist (phases 3 to 9).
 */

function BrowserFrame({ url, children }: { url: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-navy-foreground/15 bg-card text-card-foreground shadow-elegant">
      <div className="flex items-center gap-3 border-b bg-muted px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-destructive/60" />
          <span className="size-2.5 rounded-full bg-warning" />
          <span className="size-2.5 rounded-full bg-success" />
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md bg-card px-3 py-1 text-xs text-muted-foreground">
          {url}
        </span>
        <SampleBadge className="hidden sm:inline-flex" />
      </div>
      {children}
    </div>
  );
}

const stats = [
  { label: "Today's sales", value: "KES 48,250", change: "+12%", icon: TrendingUp },
  { label: "Total orders", value: "1,284", change: "+8%", icon: ShoppingBag },
  { label: "Customers", value: "936", change: "+5%", icon: Users },
  { label: "Low stock", value: "7 items", change: "Reorder", icon: AlertTriangle },
];

const bars = [38, 52, 44, 66, 58, 81, 72, 90, 64, 78, 96, 85];
const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

const orders = [
  { number: "#SH-1042", customer: "Grace Njeri", total: "KES 3,400", status: "Paid", tone: "success" },
  { number: "#SH-1041", customer: "Kevin Otieno", total: "KES 12,900", status: "Pending", tone: "warning" },
  { number: "#SH-1040", customer: "Fatuma Ali", total: "KES 1,750", status: "Delivered", tone: "success" },
] as const;

const sidebarItems = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Products", icon: Boxes },
  { label: "Orders", icon: ShoppingBag },
  { label: "Customers", icon: Users },
  { label: "AI Assistant", icon: Bot },
];

export function DashboardPreview() {
  return (
    <BrowserFrame url="app.storehub.example/dashboard">
      <div className="grid md:grid-cols-[180px_minmax(0,1fr)]">
        <aside className="hidden bg-navy p-4 text-navy-muted md:block">
          <p className="px-2 text-[10px] font-semibold uppercase tracking-widest">Mama Mboga Fresh</p>
          <ul className="mt-4 space-y-1 text-sm">
            {sidebarItems.map((item, index) => (
              <li
                key={item.label}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-2",
                  index === 0 && "bg-primary text-primary-foreground",
                )}
              >
                <item.icon className="size-4 shrink-0" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
        </aside>

        <div className="min-w-0 bg-background p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card px-3 py-2 text-xs text-muted-foreground">
              <Search className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Search products, orders, customers</span>
            </div>
            <Bell className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-[11px] font-semibold text-primary-foreground">
              MM
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-xl border bg-card p-3">
                <div className="flex items-center justify-between gap-2 text-muted-foreground">
                  <span className="truncate text-[11px]">{stat.label}</span>
                  <stat.icon className="size-3.5 shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-1.5 font-display text-base font-bold text-navy">{stat.value}</p>
                <p
                  className={cn(
                    "text-[11px] font-medium",
                    stat.change.startsWith("+") ? "text-success" : "text-warning-foreground",
                  )}
                >
                  {stat.change}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-[1.3fr_1fr]">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs font-semibold text-navy">Monthly sales</p>
              <div className="mt-4 flex h-32 items-end gap-1.5" aria-hidden="true">
                {bars.map((height, index) => (
                  <div key={index} className="flex h-full flex-1 flex-col justify-end gap-1">
                    <div
                      className={cn(
                        "rounded-t-sm",
                        index === 10 ? "bg-brand-gradient" : "bg-primary/25",
                      )}
                      style={{ height: `${height}%` }}
                    />
                    <span className="text-center text-[9px] text-muted-foreground">
                      {months[index]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs font-semibold text-navy">Recent orders</p>
              <ul className="mt-3 space-y-2.5">
                {orders.map((order) => (
                  <li
                    key={order.number}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-[11px]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-foreground">
                        {order.customer}
                      </span>
                      <span className="text-muted-foreground">
                        {order.number} · {order.total}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium",
                        order.tone === "success"
                          ? "bg-success-soft text-success"
                          : "bg-warning-soft text-warning-foreground",
                      )}
                    >
                      {order.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

const shopProducts = [
  { name: "Kitenge tote bag", price: "KES 1,200", rating: "4.8" },
  { name: "Shea body butter", price: "KES 850", rating: "4.9" },
  { name: "Beaded sandals", price: "KES 2,400", rating: "4.7" },
  { name: "Roasted coffee 500g", price: "KES 1,050", rating: "4.9" },
];

export function StorefrontPreview() {
  return (
    <BrowserFrame url="zuri-collections.storehub.example">
      <div className="bg-background">
        <div className="flex items-center justify-between gap-3 border-b bg-card px-5 py-3">
          <span className="font-display text-sm font-extrabold text-navy">Zuri Collections</span>
          <span className="hidden gap-5 text-xs text-muted-foreground sm:flex">
            <span>Shop</span>
            <span>Categories</span>
            <span>Track order</span>
          </span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <ShoppingCart className="size-4" aria-hidden="true" /> 2
          </span>
        </div>
        <div className="bg-brand-gradient px-5 py-8 text-primary-foreground">
          <p className="text-[11px] font-semibold uppercase tracking-widest opacity-80">
            New season
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold">Made in Kenya, made to last</p>
          <span className="mt-4 inline-block rounded-lg bg-card px-3 py-1.5 text-xs font-semibold text-primary">
            Shop the collection
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 p-5 lg:grid-cols-4">
          {shopProducts.map((product, index) => (
            <div key={product.name} className="rounded-xl border bg-card p-3">
              <div
                className={cn(
                  "flex aspect-square items-center justify-center rounded-lg",
                  index % 2 === 0 ? "bg-secondary" : "bg-muted",
                )}
              >
                <ShoppingBag className="size-7 text-primary/50" aria-hidden="true" />
              </div>
              <p className="mt-2.5 truncate text-xs font-semibold text-foreground">
                {product.name}
              </p>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-navy">{product.price}</span>
                <span className="flex items-center gap-0.5 text-muted-foreground">
                  <Star className="size-3 fill-warning text-warning" aria-hidden="true" />
                  {product.rating}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}

export function AiPreview() {
  return (
    <BrowserFrame url="app.storehub.example/ai-assistant">
      <div className="grid bg-background md:grid-cols-[minmax(0,1fr)_220px]">
        <div className="min-w-0 space-y-3 p-5">
          <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
            Which products should I reorder this week?
          </div>
          <div className="flex max-w-[92%] gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-primary-foreground">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 rounded-2xl rounded-tl-sm border bg-card px-4 py-3 text-sm leading-relaxed">
              Three items will run out within 5 days at the current pace:
              <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                <li>
                  <strong className="text-foreground">Shea body butter</strong>: 6 left, sells 2 a
                  day
                </li>
                <li>
                  <strong className="text-foreground">Kitenge tote bag</strong>: 9 left, sells 3 a
                  day
                </li>
                <li>
                  <strong className="text-foreground">Roasted coffee 500g</strong>: 4 left, sells 1
                  a day
                </li>
              </ul>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2.5 text-xs text-muted-foreground">
            <span className="min-w-0 flex-1 truncate">Ask about sales, stock or customers</span>
            <SendHorizontal className="size-4 shrink-0 text-primary" aria-hidden="true" />
          </div>
        </div>
        <aside className="hidden border-l bg-card p-4 md:block">
          <p className="text-xs font-semibold text-navy">Suggested questions</p>
          <ul className="mt-3 space-y-2 text-[11px] text-muted-foreground">
            {[
              "How did sales compare to last week?",
              "Who are my top 5 customers?",
              "Write a promo for slow-moving stock",
            ].map((question) => (
              <li key={question} className="rounded-lg border px-2.5 py-2">
                {question}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </BrowserFrame>
  );
}
