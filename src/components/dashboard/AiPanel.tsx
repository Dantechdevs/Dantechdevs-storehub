import { useEffect, useRef, useState } from "react";

import { ApiError, describeApiError, productService } from "@/lib/api";
import { aiService, type AiTurn, type AiUsage } from "@/lib/api/services/ai";

const btn = "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]";
const btnPrimary = `${btn} bg-violet-600 text-white shadow-sm hover:bg-violet-700`;
const btnOutline = `${btn} border border-slate-300 bg-background text-slate-800 hover:bg-slate-50`;
const field = "mt-1 w-full rounded-lg border bg-background px-3 py-2 font-normal outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 disabled:opacity-50";

const TABS = [
  { id: "chat", label: "Assistant" },
  { id: "description", label: "Product description" },
  { id: "marketing", label: "Marketing copy" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const PROMPTS = [
  "How are sales today?",
  "Which products sell best this week?",
  "What is running low on stock?",
  "Give me three ideas to boost sales this month.",
];
const TONES = ["Professional", "Friendly", "Luxury", "Playful", "Persuasive"];
const CHANNELS = [
  ["sms", "SMS (under 160 characters)"], ["whatsapp", "WhatsApp"], ["social", "Social media post"], ["email", "Email"],
] as const;

/** Plain words for the errors the backend is known to send. */
function explain(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429) return "You have used this month’s AI allowance. It resets on the date shown above, or upgrade your plan.";
    if (e.status === 503) return "AI isn’t switched on for this server yet. Ask your administrator to add the AI key.";
    if (e.status === 502) return "The AI service didn’t answer. Nothing was counted against your allowance. Try again.";
    if (e.status === 403) return "Only the owner and managers can use AI tools.";
  }
  return describeApiError(e);
}

function Meter({ usage }: { usage: AiUsage | null }) {
  if (!usage) return <div className="card muted text-sm">Loading usage…</div>;
  const unlimited = usage.limit <= 0;
  const pct = unlimited ? 0 : Math.min(100, Math.round((usage.used / usage.limit) * 100));
  const bar = pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-violet-600";
  const resets = usage.resets_at ? new Date(usage.resets_at).toLocaleDateString("en-KE", { day: "numeric", month: "short" }) : "";
  return (
    <div className="card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">AI allowance this month</h3>
        <span className="text-sm font-semibold">
          {usage.used.toLocaleString()}{unlimited ? " used" : ` of ${usage.limit.toLocaleString()} used`}
        </span>
      </div>
      {unlimited ? null : (
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className={`h-full rounded-full transition-all ${bar}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="muted mt-2 text-xs">
        {unlimited ? "No monthly limit on your plan." : `${usage.remaining.toLocaleString()} left`}
        {resets ? ` · resets ${resets}` : ""} · {usage.tokens_this_month.toLocaleString()} tokens used
      </p>
      {pct >= 90 && !unlimited ? <p className="mt-1 text-xs font-medium text-red-600">You are almost out of AI requests for this month.</p> : null}
    </div>
  );
}

function Output({ text, onRedo, busy }: { text: string; onRedo: () => void; busy: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };
  return (
    <div className="mt-4 rounded-xl border bg-slate-50 p-4">
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{text}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" className={`${btnOutline} !px-3 !py-1.5 !text-xs`} onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button>
        <button type="button" className={`${btnOutline} !px-3 !py-1.5 !text-xs`} disabled={busy} onClick={onRedo}>Regenerate</button>
      </div>
    </div>
  );
}

export function AiPanel() {
  const [tab, setTab] = useState<Tab>("chat");
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [denied, setDenied] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Assistant
  const [turns, setTurns] = useState<AiTurn[]>([]);
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  // Product description
  const [pd, setPd] = useState({ name: "", details: "", tone: "Professional" });
  const [pdOut, setPdOut] = useState("");

  // Marketing copy
  const [mk, setMk] = useState({ goal: "", channel: "sms", product_id: "" });
  const [mkOut, setMkOut] = useState("");
  const [products, setProducts] = useState<{ id: number | string; name: string }[]>([]);

  useEffect(() => {
    aiService.usage().then((r) => setUsage(r.data)).catch((e) => {
      if (e instanceof ApiError && e.status === 403) setDenied(explain(e)); else setError(explain(e));
    });
    productService.list().then((r) => setProducts(r.data)).catch(() => setProducts([]));
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [turns, busy]);

  const run = async <T extends { data: { reply: string; usage: AiUsage } }>(call: () => Promise<T>): Promise<string | null> => {
    setBusy(true);
    setError("");
    try {
      const r = await call();
      setUsage(r.data.usage);
      return r.data.reply;
    } catch (e) {
      setError(explain(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    const history = turns.slice(-10);
    setTurns((t) => [...t, { role: "user", content: message }]);
    setDraft("");
    const reply = await run(() => aiService.chat({ message, history }));
    if (reply !== null) setTurns((t) => [...t, { role: "assistant", content: reply }]);
  };

  const describe = async () => {
    const body = { name: pd.name.trim(), tone: pd.tone.toLowerCase(), ...(pd.details.trim() ? { details: pd.details.trim() } : {}) };
    const reply = await run(() => aiService.productDescription(body));
    if (reply !== null) setPdOut(reply);
  };

  const market = async () => {
    const body = { goal: mk.goal.trim(), channel: mk.channel, ...(mk.product_id ? { product_id: Number(mk.product_id) } : {}) };
    const reply = await run(() => aiService.marketingCopy(body));
    if (reply !== null) setMkOut(reply);
  };

  if (denied) return <p role="alert" className="suspended">{denied}</p>;

  const out = usage && usage.limit > 0 && usage.remaining <= 0;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">AI tools</h2>
      <Meter usage={usage} />

      <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl border bg-slate-50 p-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setError(""); }}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${tab === t.id ? "bg-white text-violet-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {error ? <p role="alert" className="suspended">{error}</p> : null}
      {out ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">You have no AI requests left this month.</p> : null}

      {tab === "chat" ? (
        <section className="card flex h-[32rem] flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
            {turns.length === 0 ? (
              <div className="py-6 text-center">
                <p className="font-semibold">Ask anything about your business</p>
                <p className="muted mb-4 text-sm">The assistant reads your sales, orders and stock. It only sees your own shop.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {PROMPTS.map((p) => (
                    <button key={p} type="button" disabled={busy || !!out} onClick={() => void send(p)}
                      className="rounded-full border px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-violet-400 hover:bg-violet-50 disabled:opacity-50">
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {turns.map((t, i) => (
              <div key={i} className={`flex ${t.role === "user" ? "justify-end" : "justify-start"}`}>
                <p className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                  t.role === "user" ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-900"}`}>{t.content}</p>
              </div>
            ))}
            {busy ? <p className="muted text-sm">Thinking…</p> : null}
            <div ref={endRef} />
          </div>
          <form className="mt-3 flex items-end gap-2 border-t pt-3" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
            <textarea className={`${field} mt-0 resize-none`} rows={2} maxLength={2000} placeholder="Type your question… (Enter to send, Shift+Enter for a new line)"
              value={draft} disabled={busy || !!out} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(draft); } }} />
            <div className="flex flex-col gap-1">
              <button type="submit" className={btnPrimary} disabled={busy || !draft.trim() || !!out}>Send</button>
              {turns.length ? <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => { setTurns([]); setError(""); }}>New chat</button> : null}
            </div>
          </form>
        </section>
      ) : null}

      {tab === "description" ? (
        <section className="card">
          <h3 className="font-bold">Product description writer</h3>
          <p className="muted mb-3 text-sm">Turn a product name and a few notes into a description you can paste into your catalogue.</p>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void describe(); }}>
            <label className="block text-sm font-semibold">Product name
              <input className={field} required maxLength={120} value={pd.name} onChange={(e) => setPd({ ...pd, name: e.target.value })} placeholder="Cotton shirt" />
            </label>
            <label className="block text-sm font-semibold">Tone
              <select className={field} value={pd.tone} onChange={(e) => setPd({ ...pd, tone: e.target.value })}>
                {TONES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold md:col-span-2">Details (optional)
              <textarea className={field} rows={3} maxLength={1000} value={pd.details} onChange={(e) => setPd({ ...pd, details: e.target.value })}
                placeholder="Material, sizes, colours, what makes it special…" />
            </label>
            <div className="md:col-span-2">
              <button type="submit" className={btnPrimary} disabled={busy || !pd.name.trim() || !!out}>{busy ? "Writing…" : "Write description"}</button>
            </div>
          </form>
          {pdOut ? <Output text={pdOut} busy={busy || !!out} onRedo={() => void describe()} /> : null}
        </section>
      ) : null}

      {tab === "marketing" ? (
        <section className="card">
          <h3 className="font-bold">Marketing copy writer</h3>
          <p className="muted mb-3 text-sm">Get a ready-to-send message for your customers. Pick a product to mention it by name.</p>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void market(); }}>
            <label className="block text-sm font-semibold md:col-span-2">What do you want to achieve?
              <textarea className={field} required rows={3} maxLength={500} value={mk.goal} onChange={(e) => setMk({ ...mk, goal: e.target.value })}
                placeholder="Announce a weekend 20% discount on dresses" />
            </label>
            <label className="block text-sm font-semibold">Channel
              <select className={field} value={mk.channel} onChange={(e) => setMk({ ...mk, channel: e.target.value })}>
                {CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">Product (optional)
              <select className={field} value={mk.product_id} onChange={(e) => setMk({ ...mk, product_id: e.target.value })}>
                <option value="">No specific product</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <div className="md:col-span-2">
              <button type="submit" className={btnPrimary} disabled={busy || !mk.goal.trim() || !!out}>{busy ? "Writing…" : "Write message"}</button>
            </div>
          </form>
          {mkOut ? <Output text={mkOut} busy={busy || !!out} onRedo={() => void market()} /> : null}
        </section>
      ) : null}
    </div>
  );
}
