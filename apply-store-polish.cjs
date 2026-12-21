// Wires the store polish into src/routes/store.$slug.tsx.
// All-or-nothing: if any anchor is missing, nothing is written.
const fs = require("fs");
const file = "src/routes/store.$slug.tsx";
const raw = fs.readFileSync(file, "utf8");
const crlf = raw.includes("\r\n");
let s = raw.replace(/\r\n/g, "\n");

if (s.includes("StoreExtras")) {
  console.log("Already applied. Nothing to do.");
  process.exit(0);
}

function swap(find, replacement, label) {
  if (!s.includes(find)) {
    console.error(`Could not find: ${label}. Nothing changed.`);
    process.exit(1);
  }
  s = s.replace(find, () => replacement);
}

swap(
  'import { CartPanel, useCart } from "@/components/store/Cart";',
  'import { CartPanel, useCart } from "@/components/store/Cart";\nimport { MobileCartBar, ProductModal, WhatsAppButton } from "@/components/store/StoreExtras";',
  "the Cart import",
);
swap(
  'const [sort, setSort] = useState("name");',
  'const [sort, setSort] = useState("name");\n  const [detail, setDetail] = useState<StoreProduct | null>(null);',
  "the sort state",
);
swap(
  '<div aria-hidden={p.image_url ? undefined : "true"}',
  '<div onClick={() => setDetail(p)} aria-hidden={p.image_url ? undefined : "true"}',
  "the product image box",
);
swap("className={`relative grid h-40", "className={`cursor-pointer relative grid h-40", "the product image classes");
swap(
  '<h2 className="font-semibold leading-snug">{p.name}</h2>',
  '<h2 className="font-semibold leading-snug"><button type="button" className="text-left hover:underline" onClick={() => setDetail(p)}>{p.name}</button></h2>',
  "the product title",
);
swap(
  '🛒 Cart{count ? ` (${count})` : ""}',
  '{shop.order ? "🧾 My order" : <>🛒 Cart{count ? ` (${count})` : ""}</>}',
  "the Cart button label",
);
swap(
  '      {open ? (\n        <div role="dialog"',
  `      <WhatsAppButton info={info} product={detail?.name ?? null} lift={count > 0 && !open} />
      <MobileCartBar count={count} subtotal={shop.cart?.subtotal ?? null} currency={info?.currency_code ?? "KES"}
        hidden={open || !!detail} onOpen={() => setOpen(true)} />
      {detail ? (
        <ProductModal p={detail} price={money(detail.price)} n={inCart(detail.id)} busy={shop.busy} locked={!!shop.order}
          onAdd={(id, q) => void shop.add(id, q)} onRemove={(id) => void shop.remove(id)}
          onViewCart={() => { setDetail(null); setOpen(true); }} onClose={() => setDetail(null)} />
      ) : null}

      {open ? (
        <div role="dialog"`,
  "the cart drawer",
);

fs.writeFileSync(file, crlf ? s.replace(/\n/g, "\r\n") : s);
console.log("Done. Store page updated.");
