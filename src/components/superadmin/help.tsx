import { useCallback, useEffect, useState, type FormEvent } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { describeApiError } from "@/lib/api";
import { helpService, type Announcement, type Module, type Ticket } from "@/lib/api/services/help";

const field = "field";
const button = "primary";

function useList<T>(get: () => Promise<{ data: T[] }>) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => get().then((r) => setRows(r.data)).catch((e) => setError(describeApiError(e))), [get]);
  useEffect(() => void load(), [load]);
  /** Runs a change, then reloads. Returns false if it failed. */
  const act = async (work: () => Promise<unknown>) => {
    setError("");
    try {
      await work();
      await load();
      return true;
    } catch (e) {
      setError(describeApiError(e));
      return false;
    }
  };
  const status = error ? <p role="alert" className="suspended">{error}</p>
    : rows === null ? <p className="muted">Loading…</p>
    : rows.length === 0 ? <p className="empty">Nothing here yet.</p> : null;
  return { rows: rows ?? [], act, status };
}

/** Reads a form, sends it, and clears it only if that worked. */
const submit = (send: (values: Record<string, string>) => Promise<boolean>) => async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (await send(Object.fromEntries(new FormData(form)) as Record<string, string>)) form.reset();
};

const ABOUT: Record<string, string> = {
  "marketing.manage": "Coupons and promotions for each store.",
  "ai.use": "AI sales, marketing and stock help.",
  "reports.view": "Sales, profit and stock reports.",
};

export function Modules() {
  const { rows, act, status } = useList<Module>(helpService.adminModules);
  return (
    <>
      <p className="muted">Switching a module off removes it for every business.</p>
      {status}
      <div className="cards">
        {rows.map((m) => (
          <section key={m.key} className="card module flex items-center justify-between gap-3">
            <div><h2>{m.label}</h2><p className="muted note">{ABOUT[m.key]}</p><p className={m.enabled ? "active" : "suspended"}>{m.enabled ? "On" : "Off"}</p></div>
            <button type="button" role="switch" aria-checked={m.enabled} aria-label={m.label} className="switch" onClick={() => (!m.enabled || window.confirm(`Switch off ${m.label} for everyone?`)) && void act(() => helpService.setModule(m.key, !m.enabled))}>
              <span />
            </button>
          </section>
        ))}
      </div>
    </>
  );
}

export function Announcements() {
  const { rows, act, status } = useList<Announcement>(helpService.adminAnnouncements);
  return (
    <>
      <form className="card grid gap-3" onSubmit={submit((v) => act(() => helpService.publish({ title: v["title"]!, body: v["body"]!, audience: v["audience"]! })))}>
        <h2>Prepare an announcement</h2>
        <label>Title<input className={field} name="title" placeholder="What’s new on StoreHub?" maxLength={120} required /></label>
        <label>Message<textarea className={field} name="body" placeholder="Write your update…" rows={6} maxLength={2000} required /></label>
        <label>Audience<select className={field} name="audience"><option value="all">All businesses</option><option value="active">Active businesses</option><option value="pending">Pending businesses</option></select></label>
        <button className={`${button} justify-self-start`}>Publish</button>
      </form>
      {status}
      {rows.map((a) => (
        <article key={a.id} className="card">
          <div className="row"><h2>{a.title}</h2><button className="suspended" onClick={() => window.confirm("Remove this announcement?") && void act(() => helpService.remove(a.id))}>Remove</button></div>
          <p>{a.body}</p>
        </article>
      ))}
    </>
  );
}

export function Support() {
  const { rows, act, status } = useList<Ticket>(helpService.adminTickets);
  const [openId, setOpenId] = useState<number | null>(null);
  const t = rows.find((x) => x.id === openId);
  return (
    <>
      {status}
      <div className="cards">
        {rows.map((x) => (
          <article key={x.id} className="card">
            <span className="pill">{x.status}</span>
            <h2 className="mt-3">{x.subject}</h2>
            <p className="muted note">{x.business}</p>
            <button type="button" className="outline" onClick={() => setOpenId(x.id)}>Open ticket</button>
          </article>
        ))}
      </div>
      <Dialog open={Boolean(t)} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent>
          <DialogTitle>{t?.subject}</DialogTitle>
          <DialogDescription>{t?.business}</DialogDescription>
          <p className="text-sm">{t?.message}</p>
          {t?.reply ? <p className="text-sm font-medium">Your reply: {t.reply}</p> : null}
          {t ? (
            <form className="grid gap-2" onSubmit={submit(async (v) => { const ok = await act(() => helpService.reply(t.id, v["reply"]!)); if (ok) setOpenId(null); return ok; })}>
              <textarea className="w-full rounded-lg border p-3 text-sm" name="reply" placeholder="Write a reply…" rows={3} required />
              <button className="justify-self-start rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Send reply</button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
