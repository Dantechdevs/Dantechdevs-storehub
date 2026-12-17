import { QRCodeCanvas } from "qrcode.react";
import { useRef, useState } from "react";

/** A button that opens a scannable code for a link, with download and WhatsApp share. */
export function QrLink({ url, title, file, shown = false }: { url: string; title: string; file: string; shown?: boolean }) {
  const [open, setOpen] = useState(shown);
  const box = useRef<HTMLDivElement>(null);
  function download() {
    const canvas = box.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${file.replace(/[^a-z0-9]+/gi, "-")}-qr.png`;
    a.click();
  }
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide QR" : "QR code"}</button>
      {open ? (
        <div ref={box} className="space-y-2" style={{ marginTop: 8 }}>
          <QRCodeCanvas value={url} size={512} marginSize={4} style={{ width: 160, height: 160 }} title={title} />
          <p className="row">
            <button type="button" onClick={download}>Download</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${title}: ${url}`)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
          </p>
        </div>
      ) : null}
    </div>
  );
}
