import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import {
  Apple,
  ChevronDown,
  Clock,
  CreditCard,
  Dumbbell,
  Headphones,
  Home,
  Info,
  Laptop,
  LayoutGrid,
  Menu,
  MessageCircle,
  Package,
  Phone,
  Search,
  Shirt,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sofa,
  Sparkles,
  Star,
  Zap,
  type LucideIcon,
} from "lucide-react";

import type { StoreCategory, StoreInfo, StoreProduct } from "@/lib/api";
import { wrap } from "@/components/store/StoreLayout";
import { openStatus } from "@/components/store/StoreProfile";

/** Put a picture in public/ and set e.g. "/store-hero.png" to use it in the banner. */
const HERO_IMAGE: string | null = null;

const BRAND = "bg-[var(--brand)] text-[var(--brand-ink)]";
const soft = (pct: number): CSSProperties => ({
  background: `color-mix(in srgb, var(--brand) ${pct}%, white)`,
});
const GRADIENT: CSSProperties = {
  background: "linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 60%, #000))",
};

const waLink = (info: StoreInfo | null) => {
  const raw = info?.settings?.whatsapp;
  return raw ? `https://wa.me/${raw.replace(/\D/g, "").replace(/^0/, "254")}` : null;
};
const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

const WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const time = (t?: string | null) => {
  if (!t) return "";
  const [h = 0, m = "00"] = t.split(":");
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? "AM" : "PM"}`;
};

function TopHours({ hours }: { hours: NonNullable<StoreInfo["settings"]>["hours"] }) {
  // Read the clock after mounting so the server and browser agree.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const h = now ? hours?.[WEEK[now.getDay()]!] : undefined;
  if (!now || !h) return null;
  const same = WEEK.every((d) => {
    const x = hours?.[d];
    return x && !x.closed && x.open === h.open && x.close === h.close;
  });
  const open = openStatus(hours, now)?.open;
  return (
    <span className="inline-flex items-center gap-2">
      <Clock className="size-4" />
      {h.closed ? "Closed today" : `${same ? "Every day" : "Today"} ${time(h.open)} – ${time(h.close)}`}
      <span className={`size-2 rounded-full ${open ? "bg-emerald-400" : "bg-rose-400"}`} />
      {open ? "Open now" : "Closed now"}
    </span>
  );
}

const SOCIAL_PATHS = {
  Facebook: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z",
  Instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17.5 6.5h.01",
  WhatsApp: "M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1",
};

/** Icons for the links the shop owner has filled in. */
function Socials({ info }: { info: StoreInfo | null }) {
  const links = [
    ["Facebook", info?.settings?.facebook],
    ["Instagram", info?.settings?.instagram],
    ["WhatsApp", waLink(info)],
  ] as const;
  return (
    <span className="inline-flex items-center gap-3">
      {links.map(([name, href]) =>
        href ? (
          <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name} title={name}>
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={SOCIAL_PATHS[name]} />
            </svg>
          </a>
        ) : null,
      )}
    </span>
  );
}

export function StoreTop({
  info,
  search,
  onSearch,
  count,
  hasOrder,
  onCart,
  cats,
  category,
  onPick,
}: {
  info: StoreInfo | null;
  search: string;
  onSearch: (v: string) => void;
  count: number;
  hasOrder: boolean;
  onCart: () => void;
  cats: StoreCategory[];
  category: number | null;
  onPick: (id: number | null) => void;
}) {
  const link =
    "inline-flex shrink-0 items-center gap-2 px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-[var(--brand)]";
  const choose = (id: number | null) => (e: MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.closest("details")?.removeAttribute("open");
    onPick(id);
    goTo("products");
  };
  const searchBox = (
    <form
      role="search"
      className="flex w-full items-center rounded-xl bg-slate-100 p-1 ring-[var(--brand)] focus-within:ring-2"
      onSubmit={(e) => (e.preventDefault(), goTo("products"))}
    >
      <input
        type="search"
        aria-label="Search products"
        placeholder="Search for products..."
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm outline-none"
      />
      <button type="submit" aria-label="Search" className={`rounded-lg px-4 py-2 ${BRAND}`}>
        <Search className="size-4" />
      </button>
    </form>
  );

  return (
    <>
      <div className={`text-xs ${BRAND}`}>
        <div
          style={wrap}
          className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 py-2 sm:justify-start"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="size-4" />
            Secure M-Pesa payments
          </span>
          {waLink(info) ? (
            <a href={waLink(info)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
              <Headphones className="size-4" />
              24/7 Support
            </a>
          ) : null}
          {info?.phone ? (
            <a href={`tel:${info.phone}`} className="inline-flex items-center gap-2">
              <Phone className="size-4" />
              {info.phone}
            </a>
          ) : null}
          {info?.address ? <span className="hidden sm:inline">{info.address}</span> : null}
          <span className="inline-flex items-center gap-4 sm:ml-auto">
            <TopHours hours={info?.settings?.hours} />
            <Socials info={info} />
          </span>
        </div>
      </div>

      <div
        role="banner"
        className="sticky top-0 z-30 border-b border-slate-200/70 bg-white shadow-sm"
      >
        <div style={wrap} className="flex items-center gap-4 px-4 py-2">
          <a href="#top" className="flex min-w-0 items-center gap-3">
            {info?.logo_url ? (
              <img
                src={info.logo_url}
                alt=""
                className="size-10 shrink-0 rounded-xl object-contain"
              />
            ) : (
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl text-xl font-bold ${BRAND}`}
              >
                {(info?.name ?? "S").charAt(0).toUpperCase()}
              </span>
            )}
            <strong className="line-clamp-2 max-w-44 text-lg leading-tight text-[var(--brand)]">
              {info?.name ?? "Online store"}
            </strong>
          </a>
          <div className="mx-auto hidden max-w-2xl flex-1 md:block">{searchBox}</div>
          <button
            type="button"
            onClick={onCart}
            aria-label={`Open cart, ${count} items`}
            className="relative ml-auto grid size-11 shrink-0 place-items-center rounded-full text-[var(--brand)] md:ml-0"
            style={soft(10)}
          >
            <ShoppingCart className="size-5" />
            {count > 0 || hasOrder ? (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">
                {hasOrder ? "!" : count}
              </span>
            ) : null}
          </button>
        </div>
        <div className="px-4 pb-3 md:hidden">{searchBox}</div>
      </div>

      <div className="border-b border-slate-200/70 bg-white">
        <div style={wrap} className="flex flex-wrap items-center gap-x-2 px-4">
          <details className="relative">
            <summary className="my-1.5 flex w-56 cursor-pointer list-none items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
              <Menu className="size-4" />
              All Categories
              <ChevronDown className="ml-auto size-4" />
            </summary>
            <div className="absolute left-0 top-full z-20 max-h-80 w-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
              {[{ id: null, name: "All products" }, ...cats].map((c) => (
                <button
                  key={c.id ?? "all"}
                  type="button"
                  onClick={choose(c.id)}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 ${category === c.id ? "font-semibold text-[var(--brand)]" : ""}`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </details>
          <div className="flex min-w-0 overflow-x-auto">
            <a
              href="#top"
              className={`${link} border-b-2 border-[var(--brand)] !text-[var(--brand)]`}
            >
              <Home className="size-4" />
              Home
            </a>
            <a href="#categories" className={link}>
              <LayoutGrid className="size-4" />
              Categories
            </a>
            <a href="#products" className={link}>
              <Star className="size-4" />
              Products
            </a>
            <a href="#about" className={link}>
              <Info className="size-4" />
              About
            </a>
            <a href="#contact" className={link}>
              <Phone className="size-4" />
              Contact
            </a>
          </div>
        </div>
      </div>
    </>
  );
}

export function StoreBanner({
  info,
  featured,
}: {
  info: StoreInfo | null;
  featured: StoreProduct[];
}) {
  const wa = waLink(info);
  const shots = featured.filter((p) => p.image_url).slice(0, 3);
  const points = [
    { Icon: CreditCard, title: "M-Pesa Checkout", text: "Pay from your phone" },
    { Icon: ShieldCheck, title: "Secure Shopping", text: "Shop with confidence" },
    { Icon: Zap, title: "Live Stock", text: "See what is available" },
    {
      Icon: MessageCircle,
      title: wa ? "Chat Support" : "Easy Ordering",
      text: wa ? "Talk to us on WhatsApp" : "Order in a few taps",
    },
  ];
  return (
    <div id="top" style={wrap} className="grid gap-3 px-4 pt-3 lg:grid-cols-[1fr_270px]">
      <section
        className="relative flex min-h-60 items-center overflow-hidden rounded-2xl"
        style={soft(16)}
      >
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-24 size-96 rounded-full"
          style={soft(28)}
        />
        <div className="relative z-10 min-w-0 flex-1 px-6 py-4 sm:px-10">
          <span className={`inline-block rounded-full px-4 py-1 text-xs font-semibold ${BRAND}`}>
            Welcome to {info?.name ?? "our store"}
          </span>
          {/* Inline size: the shared .sa h1 rule would otherwise shrink it. */}
          <h1
            className="mt-3 max-w-md font-extrabold leading-tight tracking-tight text-slate-900"
            style={{ fontSize: "clamp(1.6rem, 3vw, 2.25rem)" }}
          >
            Shop the Best, Right Here
          </h1>
          <p className="mt-3 line-clamp-2 max-w-md text-sm text-slate-700">
            {info?.description || "Great quality at fair prices. Order online and pay with M-Pesa."}
          </p>
          <a
            href="#products"
            className={`mt-3 inline-block rounded-full px-7 py-2.5 text-sm font-bold shadow-lg transition hover:brightness-110 ${BRAND}`}
          >
            Shop Now →
          </a>
        </div>
        {HERO_IMAGE ? (
          <img
            src={HERO_IMAGE}
            alt=""
            className="relative hidden h-60 w-1/2 self-end object-contain object-bottom md:block"
          />
        ) : shots.length ? (
          <div aria-hidden="true" className="relative mr-8 hidden w-2/5 justify-center gap-3 md:flex">
            {shots.map((p, i) => (
              <div
                key={p.id}
                className={`aspect-[3/4] w-28 rounded-2xl bg-white p-2 shadow-xl ${["-rotate-6", "-translate-y-4", "rotate-6"][i]}`}
              >
                <img src={p.image_url!} alt="" className="h-full w-full object-contain" />
              </div>
            ))}
          </div>
        ) : null}
      </section>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {points.map(({ Icon, title, text }) => (
          <div
            key={title}
            className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-slate-100"
          >
            <span
              className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--brand)]"
              style={soft(10)}
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">{title}</p>
              <p className="text-xs text-slate-500">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CATEGORY_ICONS: [RegExp, LucideIcon][] = [
  [/phone|tablet|mobile/i, Smartphone],
  [/computer|laptop|electronic/i, Laptop],
  [/fashion|cloth|wear|shoe/i, Shirt],
  [/home|furniture|living|kitchen/i, Sofa],
  [/beauty|health|cosmetic/i, Sparkles],
  [/sport|fitness|gym/i, Dumbbell],
  [/grocer|food|drink|fruit/i, Apple],
];
/** Photos in public/, by category name, e.g. { Fashion: "/cats/fashion.png" } */
const CATEGORY_IMAGES: Record<string, string> = {};
const PASTELS = [
  "#e8e9fd",
  "#fdeedd",
  "#def3e7",
  "#ece5fc",
  "#fce3ee",
  "#e0eafd",
  "#fbe4e4",
  "#e6edf7",
];

export function CategoryTiles({
  cats,
  category,
  onPick,
}: {
  cats: StoreCategory[];
  category: number | null;
  onPick: (id: number | null) => void;
}) {
  const shown = cats.filter((c) => c.products_count > 0 || c.id === category);
  if (!shown.length) return null;
  return (
    <div id="categories" style={wrap} className="scroll-mt-32 px-4 pt-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <LayoutGrid className="size-5 text-[var(--brand)]" />
          Shop by Category
        </h2>
        <button
          type="button"
          onClick={() => onPick(null)}
          className="text-sm font-semibold text-[var(--brand)]"
        >
          View all →
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {shown.map((c, i) => {
          const Icon = CATEGORY_ICONS.find(([re]) => re.test(c.name))?.[1] ?? Package;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={category === c.id}
              onClick={() => (onPick(c.id), goTo("products"))}
              className={`flex min-w-28 max-w-44 flex-1 flex-col items-center gap-1 rounded-xl border-2 p-2 transition hover:-translate-y-0.5 ${category === c.id ? "border-[var(--brand)]" : "border-transparent"}`}
              style={{ background: PASTELS[i % PASTELS.length] }}
            >
              {CATEGORY_IMAGES[c.name] ? (
                <img src={CATEGORY_IMAGES[c.name]} alt="" className="h-12 w-full object-contain" />
              ) : (
                <Icon className="size-8 text-slate-700" strokeWidth={1.5} />
              )}
              <span className="text-center text-xs font-bold text-slate-900">{c.name}</span>
              <span className="text-[11px] text-slate-500">
                {c.products_count} {c.products_count === 1 ? "item" : "items"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ShopCard({
  p,
  price,
  n,
  busy,
  locked,
  onOpen,
  onAdd,
}: {
  p: StoreProduct;
  price: string;
  n: number;
  busy: boolean;
  locked: boolean;
  onOpen: () => void;
  onAdd: (id: number) => void;
}) {
  return (
    <article className="flex flex-col rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-0.5 hover:shadow-lg">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`View ${p.name}`}
        className="relative block h-32 w-full"
      >
        {p.image_url ? (
          <img
            src={p.image_url}
            alt={p.name}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        ) : (
          <span
            className="grid h-full w-full place-items-center rounded-lg text-5xl font-bold text-[var(--brand)]"
            style={soft(10)}
          >
            {p.name.charAt(0).toUpperCase()}
          </span>
        )}
        {p.in_stock && p.compare_at_price ? (
          <span className="absolute left-0 top-0 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
            -{Math.max(1, Math.round((1 - Number(p.price) / Number(p.compare_at_price)) * 100))}%
          </span>
        ) : null}
        {!p.in_stock ? (
          <span className="absolute left-0 top-0 rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
            Sold out
          </span>
        ) : null}
      </button>
      <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-slate-900">
        {p.name}
      </h3>
      <p className="my-1 text-base font-extrabold text-[var(--brand)]">
        {p.variants?.some((v) => v.price !== p.price) ? <span className="mr-1 text-xs font-medium">from</span> : null}
        {price}
        {p.compare_at_price ? (
          <s className="ml-2 text-xs font-medium text-slate-400">{Number(p.compare_at_price).toLocaleString("en-KE")}</s>
        ) : null}
      </p>
      <button
        type="button"
        disabled={!p.in_stock || p.prescription_only || busy || locked}
        onClick={() => (p.variants?.length ? onOpen() : onAdd(p.id))}
        className={`mt-auto flex w-full items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-semibold transition hover:brightness-110 ${BRAND}`}
      >
        <ShoppingCart className="size-4" />
        {p.prescription_only ? "Prescription needed" : !p.in_stock ? "Sold out" : p.variants?.length ? (n > 0 ? `Choose options (${n})` : "Choose options") : n > 0 ? `Add more (${n})` : "Add to Cart"}
      </button>
    </article>
  );
}

export function PromoCard({ info }: { info: StoreInfo | null }) {
  const wa = waLink(info);
  return (
    <div
      id="contact"
      className="scroll-mt-32 self-start rounded-2xl p-6 text-[var(--brand-ink)] shadow-lg"
      style={GRADIENT}
    >
      <p className="text-2xl font-extrabold leading-tight">Your One-Stop Online Store</p>
      <p className="mt-3 text-sm opacity-90">
        Shop from anywhere, anytime. Order online and pay securely with M-Pesa.
      </p>
      <a
        href={wa ?? "#products"}
        {...(wa ? { target: "_blank", rel: "noreferrer" } : {})}
        className="mt-5 inline-block rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-900"
      >
        {wa ? "Chat on WhatsApp →" : "Start Shopping →"}
      </a>
    </div>
  );
}
