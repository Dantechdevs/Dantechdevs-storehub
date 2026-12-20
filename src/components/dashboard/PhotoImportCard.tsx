import { useRef, useState, type DragEvent } from "react";

import { apiRequest } from "@/lib/api/client";
import { getApiBaseUrl } from "@/lib/api/config";
import { getAuthToken, getBusinessId } from "@/lib/api/token";
import { describeApiError } from "@/lib/api";

interface Row { file: string; reason?: string; product?: string; sku?: string | null }
type Key = "attached" | "skipped" | "unmatched" | "rejected";
interface Report {
  committed: boolean;
  attached: Row[]; skipped: Row[]; unmatched: Row[]; rejected: Row[];
  summary: Record<Key, number>;
}

const ICONS: Record<string, string> = {
  upload: "M12 16V4m0 0-4 4m4-4 4 4M4 20h16",
  download: "M12 4v12m0 0 4-4m-4 4-4-4M4 20h16",
  check: "M20 6 9 17l-5-5",
  image: "M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M9 9a1 1 0 1 0 0 .01",
  x: "M18 6 6 18M6 6l12 12",
  file: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6",
};
function Icon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const base = "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]";
const primary = `${base} bg-indigo-600 text-white shadow-sm hover:bg-indigo-700`;
const outline = `${base} border border-slate-300 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50`;
const quiet = `${base} !px-3 !py-1.5 !text-xs text-slate-600 hover:bg-slate-100`;

const GROUPS: { key: Key; label: string; tone: string; help: string }[] = [
  { key: "attached", label: "Will be attached", tone: "border-emerald-200 bg-emerald-50 text-emerald-700", help: "Matched to a product by SKU or name." },
  { key: "skipped", label: "Skipped", tone: "border-amber-200 bg-amber-50 text-amber-700", help: "Product already has a photo, or another file matched it first." },
  { key: "unmatched", label: "No matching product", tone: "border-slate-200 bg-slate-50 text-slate-700", help: "Rename the file to the product’s SKU and try again." },
  { key: "rejected", label: "Rejected", tone: "border-red-200 bg-red-50 text-red-700", help: "Not a PNG, JPG or WebP photo, or larger than 2 MB." },
];

function Steps({ step }: { step: 1 | 2 | 3 }) {
  const items = ["Choose zip", "Review", "Done"];
  return (
    <ol className="flex items-center gap-2 text-xs font-medium">
      {items.map((label, i) => {
        const n = i + 1;
        const on = n <= step;
        return (
          <li key={label} className="flex items-center gap-2">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${on ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-500"}`}>
              {n < step ? <Icon name="check" className="h-3.5 w-3.5" /> : n}
            </span>
            <span className={on ? "text-slate-900" : "text-slate-400"}>{label}</span>
            {n < 3 ? <span className="mx-1 h-px w-6 bg-slate-300" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function PhotoImportCard({ onDone }: { onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [replace, setReplace] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const send = async (zip: File, commit: boolean, replaceExisting: boolean): Promise<Report | null> => {
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("zip", zip);
      body.append("replace_existing", replaceExisting ? "1" : "0");
      if (commit) body.append("commit", "1");
      const r = await apiRequest<{ data: Report }>("products/images/import", { method: "POST", body });
      return r.data;
    } catch (e) {
      setError(describeApiError(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!/\.zip$/i.test(f.name)) return setError("Please choose a .zip file.");
    if (f.size > 50 * 1024 * 1024) return setError("That zip is larger than 50 MB. Split it into smaller zips.");
    setFile(f);
    setReport(null);
    setReport(await send(f, false, replace));
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!busy) void pick(e.dataTransfer.files?.[0]);
  };

  const toggleReplace = async (v: boolean) => {
    setReplace(v);
    if (file) setReport(await send(file, false, v));
  };

  const confirm = async () => {
    if (!file) return;
    const done = await send(file, true, replace);
    if (done) { setReport(done); onDone?.(); }
  };

  const reset = () => {
    setFile(null);
    setReport(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const downloadProblems = () => {
    if (!report) return;
    const lines = [["status", "file", "product", "sku", "reason"].map(csvCell).join(",")];
    (["skipped", "unmatched", "rejected"] as Key[]).forEach((k) =>
      report[k].forEach((r) => lines.push([k, r.file, r.product, r.sku, r.reason].map(csvCell).join(","))));
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "photo-import-report.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportZip = async () => {
    const baseUrl = getApiBaseUrl();
    if (baseUrl === null) return setError("The API address is not set.");
    setExporting(true);
    setError("");
    try {
      const headers: Record<string, string> = { Accept: "application/zip, application/json" };
      const token = getAuthToken();
      const biz = getBusinessId();
      if (token !== null) headers["Authorization"] = `Bearer ${token}`;
      if (biz !== null) headers["X-Business-ID"] = biz;
      if (baseUrl.includes("ngrok")) headers["ngrok-skip-browser-warning"] = "1";
      const res = await fetch(`${baseUrl}/products/images/export`, { headers });
      if (!res.ok) {
        let msg = `The export failed (${res.status}).`;
        try { const j = await res.json(); if (typeof j?.message === "string") msg = j.message; } catch { /* keep default */ }
        throw new Error(msg);
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "product-photos.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The export failed.");
    } finally {
      setExporting(false);
    }
  };

  const done = report?.committed === true;
  const step: 1 | 2 | 3 = done ? 3 : report || busy ? 2 : 1;
  const problems = report ? report.summary.skipped + report.summary.unmatched + report.summary.rejected : 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Icon name="image" className="h-5 w-5" /></span>
          <div>
            <h3 className="font-bold">Bulk photos</h3>
            <p className="text-sm text-slate-500">Add photos to many products at once. Name each file after the product’s SKU, for example <code className="rounded bg-slate-100 px-1">WCH-001.jpg</code>.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={outline} disabled={exporting} onClick={() => void exportZip()}>
            <Icon name="download" />{exporting ? "Preparing…" : "Export photos"}
          </button>
          <button type="button" className={open ? outline : primary} onClick={() => setOpen((o) => !o)}>
            <Icon name={open ? "x" : "upload"} />{open ? "Close" : "Import from zip"}
          </button>
        </div>
      </div>

      {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      {open ? (
        <div className="mt-5 space-y-5 border-t pt-5">
          <Steps step={step} />

          {!done ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={drop}
              className={`flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${dragging ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-slate-50/50"}`}>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-indigo-600 shadow-sm">
                <Icon name={file ? "file" : "upload"} className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold">{file ? file.name : "Drag your zip here"}</p>
              <p className="text-xs text-slate-500">PNG, JPG or WebP, up to 2 MB each. Zip up to 50 MB, 300 photos. Photos are resized and optimised automatically.</p>
              <button type="button" className={outline} disabled={busy} onClick={() => inputRef.current?.click()}>
                {file ? "Choose a different zip" : "Choose zip file"}
              </button>
              <input ref={inputRef} type="file" accept=".zip,application/zip" className="sr-only"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void pick(f); }} />
            </div>
          ) : null}

          {!done ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={replace} disabled={busy}
                onChange={(e) => void toggleReplace(e.target.checked)} />
              Replace photos that products already have
            </label>
          ) : null}

          <details className="rounded-xl bg-slate-50 px-4 py-2 text-sm">
            <summary className="cursor-pointer font-medium">How should I name the files?</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
              <li>Use the product’s SKU: <code>WCH-001.jpg</code> matches SKU <code>WCH-001</code>. Upper or lower case, dashes or underscores all work.</li>
              <li>If a product has no SKU, the product name works when it is unique.</li>
              <li>One photo per product. A second file for the same product is skipped.</li>
              <li>Tip: use <strong>Export photos</strong> first to see the naming, and to keep a backup.</li>
            </ul>
          </details>

          {busy ? (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
              {report ? "Saving photos…" : "Checking your zip…"}
            </div>
          ) : null}

          {report ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {GROUPS.map((g) => (
                  <div key={g.key} className={`rounded-xl border p-4 ${g.tone}`}>
                    <p className="text-3xl font-bold">{report.summary[g.key]}</p>
                    <p className="text-xs font-semibold">{done && g.key === "attached" ? "Attached" : g.label}</p>
                  </div>
                ))}
              </div>

              {GROUPS.filter((g) => report[g.key].length > 0).map((g) => (
                <details key={g.key} className="rounded-xl border" open={g.key !== "attached"}>
                  <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">{g.label} ({report[g.key].length})</summary>
                  <p className="px-4 text-xs text-slate-500">{g.help}</p>
                  <ul className="max-h-56 divide-y overflow-y-auto px-4 pb-2 text-sm">
                    {report[g.key].map((r, i) => (
                      <li key={`${r.file}-${i}`} className="py-1.5">
                        <span className="font-mono text-xs">{r.file}</span>
                        {r.product ? <span> → {r.product}{r.sku ? ` (${r.sku})` : ""}</span> : null}
                        {r.reason ? <span className="block text-xs text-slate-500">{r.reason}</span> : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}

              {problems > 0 ? (
                <button type="button" className={quiet} onClick={downloadProblems}>
                  <Icon name="download" className="h-3.5 w-3.5" />Download list of {problems} problem file{problems === 1 ? "" : "s"} (CSV)
                </button>
              ) : null}

              {done ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
                  <Icon name="check" className="h-5 w-5" />
                  <span>{report.summary.attached} photo{report.summary.attached === 1 ? "" : "s"} saved to your products.</span>
                  <span className="ml-auto flex gap-2">
                    <button type="button" className={outline} onClick={() => window.location.reload()}>Reload products</button>
                    <button type="button" className={outline} onClick={reset}>Import another zip</button>
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className={primary} disabled={busy || report.summary.attached === 0} onClick={() => void confirm()}>
                    <Icon name="check" />{busy ? "Saving…" : `Confirm and attach ${report.summary.attached} photo${report.summary.attached === 1 ? "" : "s"}`}
                  </button>
                  <button type="button" className={outline} disabled={busy} onClick={reset}>Cancel</button>
                  <p className="text-xs text-slate-500">This is only a preview. Nothing is saved until you confirm.</p>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
