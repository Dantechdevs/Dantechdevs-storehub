import { useCallback, useEffect, useState, type FormEvent } from "react";

import { describeApiError } from "@/lib/api";
import { helpService, type Announcement, type Module, type Ticket } from "@/lib/api/services/help";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const button = "rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white";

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

export function Modules() {
  const { rows, act, status } = useList<Module>(helpService.adminModules);
  return (
    <>
      <p className="muted">Switching a module off removes it for every business.</p>
      {status}
      <div className="cards">
        {rows.map((m) => (
          <section key={m.key} className="card module flex items-center justify-between gap-3">
            <div><h2>{m.label}</h2><p className={m.enabled ? "active" : "suspended"}>{m.enabled ? "On" : "Off"}</p></div>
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
      <form className="card grid gap-3" onSubmit={submit((v) => act(() => helpService.publish({ title: v["title"]!, body: v["body"]! })))}>
        <input className={field} name="title" placeholder="Title" maxLength={120} required />
        <textarea className={field} name="body" placeholder="Message to all businesses" rows={3} maxLength={2000} required />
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
  return (
    <>
      {status}
      {rows.map((t) => (
        <article key={t.id} className="card">
          <div className="row"><h2>{t.subject}</h2><span className="tag">{t.status}</span></div>
          <p className="muted">{t.business}</p>
          <p>{t.message}</p>
          <form className="mt-3 grid gap-2" onSubmit={submit((v) => act(() => helpService.reply(t.id, v["reply"]!)))}>
            {t.reply ? <p className="active">Your reply: {t.reply}</p> : null}
            <textarea className={field} name="reply" placeholder="Write a reply" rows={2} required />
            <button className={`${button} justify-self-start`}>Send reply</button>
          </form>
        </article>
      ))}
    </>
  );
}
