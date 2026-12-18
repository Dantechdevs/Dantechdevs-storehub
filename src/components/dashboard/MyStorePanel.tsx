import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState } from "react";

import { StoreHeader } from "@/components/store/StoreProfile";
import { storefrontService, type MyStore, type StoreInfo } from "@/lib/api";
import type { Day } from "@/lib/api/services/settings";

function openNow(info: StoreInfo | null) {
  const now = new Date();
  const day = (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as Day[])[now.getDay()]!;
  const h = info?.settings?.hours?.[day];
  if (!h) return null;
  const time = now.toTimeString().slice(0, 5);
  return !h.closed && !!h.open && !!h.close && time >= h.open && time < h.close;
}

export function MyStorePanel({ store, url, onSettings }: { store: MyStore | null; url: string; onSettings?: (() => void) | undefined }) {
  const [info, setInfo] = useState<StoreInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const [phone, setPhone] = useState(true);
  const qr = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (store) storefrontService.info(store.slug).then((r) => setInfo(r.data)).catch(() => setInfo(null));
  }, [store]);
  if (!store) return <p className="card muted">Store details could not be loaded.</p>;

  const open = openNow(info);
  const s = info?.settings ?? {};
  const checks: [string, boolean][] = [
    ["Products listed", store.products > 0], ["Logo", !!info?.logo_url], ["Shop description", !!info?.description],
    ["Phone or WhatsApp", !!(info?.phone || s.whatsapp)], ["Address", !!info?.address],
    ["Map location", !!info?.latitude], ["Opening hours", !!s.hours && Object.keys(s.hours).length > 0],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  const text = encodeURIComponent(`Shop with ${store.name} online: ${url}`);

  function poster(save: boolean) {
    const canvas = qr.current?.querySelector("canvas");
    if (!canvas) return;
    const data = canvas.toDataURL("image/png");
    if (save) {
      Object.assign(document.createElement("a"), { href: data, download: `${store!.slug}-qr.png` }).click();
      return;
    }
    const win = window.open("", "_blank");
    if (!win) return;
    const doc = win.document;
    doc.body.style.cssText = "text-align:center;font-family:sans-serif";
    const add = (tag: string, props: object) => doc.body.appendChild(Object.assign(doc.createElement(tag), props));
    add("h1", { textContent: store!.name });
    add("h2", { textContent: "Scan to shop online" });
    add("img", { src: data, width: 360, onload: () => win.print() });
    add("p", { textContent: url });
  }

  return (
    <div className="space-y-4">
      <section className="card" style={{ padding: 0, overflow: "hidden" }}>
        <StoreHeader info={info ?? store}>
          <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-slate-900">
            {store.status !== "active" ? "Suspended" : open === null ? "Online" : open ? "● Open now" : "Closed now"}
          </span>
        </StoreHeader>
        <div className="row" style={{ padding: 20 }}>
          <code className="break-all">{url}</code>
          <p className="row">
            <button onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}>{copied ? "Copied ✓" : "Copy link"}</button>
            <a href={`https://wa.me/?text=${text}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">Facebook</a>
            <a href={url} target="_blank" rel="noreferrer">Visit store ↗</a>
          </p>
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2>Store readiness: {done} of {checks.length}</h2>
          <progress className="w-full" style={{ accentColor: "#4f46e5" }} value={done} max={checks.length} aria-label="Store readiness" />
          {checks.map(([label, ok]) => (
            <p key={label} className="row"><span>{label}</span><span className={ok ? "active" : "suspended"}>{ok ? "✓ Done" : "Missing"}</span></p>
          ))}
          {onSettings && done < checks.length ? <button onClick={onSettings}>Complete in Settings</button> : null}
        </section>
        <section className="card space-y-3 text-center">
          <h2>Counter poster</h2>
          <div ref={qr} className="flex justify-center">
            <QRCodeCanvas value={url} size={720} marginSize={4} style={{ width: 200, height: 200 }} title={store.name} />
          </div>
          <p className="muted">Customers scan this to shop from their phone.</p>
          <p className="flex justify-center gap-2"><button onClick={() => poster(false)}>Print poster</button><button onClick={() => poster(true)}>Download QR</button></p>
        </section>
      </div>
      <section className="card space-y-3">
        <div className="row">
          <h2>Live preview</h2>
          <button onClick={() => setPhone(!phone)}>{phone ? "Show desktop view" : "Show phone view"}</button>
        </div>
        <iframe title="Store preview" src={url} className="mx-auto block rounded-xl border-4 border-slate-800" style={{ width: phone ? 380 : "100%", maxWidth: "100%", height: 640 }} />
      </section>
    </div>
  );
}
