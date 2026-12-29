import { useEffect, useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "@/lib/api";
import { paymentAccountService, type PaymentAccount, type PaymentAccountInput, type PaymentAccountState } from "@/lib/api/services/payment-account";

const input = "mt-1 w-full rounded-lg border bg-background px-3 py-2 font-normal outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30";
const primary = "rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50";
const outline = "rounded-lg border border-slate-300 bg-background px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";

const empty: PaymentAccountInput = {
  account_type: "paybill", shortcode: "", till_number: "", consumer_key: "", consumer_secret: "", passkey: "", environment: "sandbox",
};

const describe = (a: PaymentAccount) =>
  `${a.account_type === "till" ? `Till ${a.till_number} (store ${a.shortcode})` : `Paybill ${a.shortcode}`}, ${a.environment === "production" ? "live" : "sandbox"}`;

export function PaymentsPanel() {
  const [state, setState] = useState<PaymentAccountState | null>(null);
  const [form, setForm] = useState(empty);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [hidden, setHidden] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (e) {
      // Only the owner may see this; the server answers 403 to everyone else.
      if (e instanceof ApiError && e.status === 403 && e.message === "Your role cannot do this.") setHidden(true);
      else setError(e instanceof ApiError ? (Object.values(e.fieldErrors)[0]?.[0] ?? e.message) : describeApiError(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void run(async () => setState((await paymentAccountService.show()).data));
  }, []);

  if (hidden) return null;

  const set = (patch: Partial<PaymentAccountInput>) => setForm((f) => ({ ...f, ...patch }));
  const field = (key: "shortcode" | "till_number" | "consumer_key" | "consumer_secret" | "passkey", label: string, secret = false) => (
    <label className="block text-sm font-semibold">
      {label}
      <input className={input} required type={secret ? "password" : "text"} autoComplete={secret ? "new-password" : "off"}
        inputMode={secret ? undefined : "numeric"} value={form[key]} onChange={(e) => set({ [key]: e.target.value.trim() })} />
    </label>
  );

  const save = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      setState((await paymentAccountService.save(form)).data);
      setForm(empty); // secrets do not stay in the page
      setMessage("Saved. Now send a KES 1 test payment.");
    });
  };

  return (
    <section className="card space-y-4" aria-labelledby="payments-title">
      <div>
        <h3 id="payments-title" className="font-bold">Payments (M-Pesa)</h3>
        <p className="muted text-sm">Customers pay straight into your own paybill or till.</p>
      </div>

      {state ? (
        <p className={`rounded-lg border p-3 text-sm font-medium ${state.active ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
          {state.active ? `M-Pesa is on: ${describe(state.active)}.` : "M-Pesa is off. Your online store cannot take orders until an account passes its test."}
        </p>
      ) : null}

      {state?.pending ? (
        <div className="space-y-3 rounded-lg border p-3">
          <p className="text-sm"><strong>Waiting for test:</strong> {describe(state.pending)}</p>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
            e.preventDefault();
            void run(async () => setMessage((await paymentAccountService.test(phone)).message));
          }}>
            <label className="block text-sm font-semibold">
              Your M-Pesa phone
              <input className={input} required inputMode="tel" placeholder="0712 345 678" value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[\s()-]/g, ""))} />
            </label>
            <button className={primary} disabled={busy}>Send KES 1 test</button>
            <button type="button" className={outline} disabled={busy} onClick={() => void run(async () => {
              setState((await paymentAccountService.verify()).data);
              setMessage("Test passed. M-Pesa is on.");
            })}>I have paid, check now</button>
          </form>
        </div>
      ) : null}

      {error ? <p role="alert" className="suspended">{error}</p> : null}
      {message ? <p role="status" className="text-sm font-medium text-emerald-700">{message}</p> : null}

      <details>
        <summary className="cursor-pointer text-sm font-semibold text-violet-700">
          {state?.active || state?.pending ? "Change M-Pesa details" : "Add M-Pesa details"}
        </summary>
        <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={save}>
          <label className="block text-sm font-semibold">
            Account type
            <select className={input} value={form.account_type} onChange={(e) => set({ account_type: e.target.value as PaymentAccountInput["account_type"] })}>
              <option value="paybill">Paybill</option>
              <option value="till">Till (Buy Goods)</option>
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Environment
            <select className={input} value={form.environment} onChange={(e) => set({ environment: e.target.value as PaymentAccountInput["environment"] })}>
              <option value="sandbox">Sandbox (testing)</option>
              <option value="production">Live</option>
            </select>
          </label>
          {field("shortcode", form.account_type === "till" ? "Store or head office number" : "Paybill number")}
          {form.account_type === "till" ? field("till_number", "Till number") : null}
          {field("consumer_key", "Consumer key", true)}
          {field("consumer_secret", "Consumer secret", true)}
          {field("passkey", "Passkey", true)}
          <p className="muted text-xs md:col-span-2">
            These come from your Safaricom Daraja app. They are stored encrypted and never shown again.
          </p>
          <div className="md:col-span-2"><button className={primary} disabled={busy}>{busy ? "Please wait…" : "Save details"}</button></div>
        </form>
      </details>

      {state?.active || state?.pending ? (
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          {confirmOff ? (
            <>
              <span className="text-sm">Stop taking M-Pesa payments?</span>
              <button type="button" className={outline} disabled={busy} onClick={() => void run(async () => {
                setState((await paymentAccountService.disable()).data);
                setConfirmOff(false);
              })}>Yes, turn off</button>
              <button type="button" className={outline} onClick={() => setConfirmOff(false)}>Keep it on</button>
            </>
          ) : (
            <button type="button" className={outline} onClick={() => setConfirmOff(true)}>Turn off M-Pesa</button>
          )}
        </div>
      ) : null}
    </section>
  );
}
