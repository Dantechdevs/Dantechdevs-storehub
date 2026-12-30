import { useCallback, useEffect, useState, type FormEvent } from "react";

import { describeApiError } from "@/lib/api";
import { helpService, type Announcement, type Ticket } from "@/lib/api/services/help";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";

export function AnnouncementBanner() {
  const [rows, setRows] = useState<Announcement[]>([]);
  useEffect(() => {
    helpService.announcements().then((r) => setRows(r.data)).catch(() => {});
  }, []);
  return (
    <>
      {rows.map((a) => (
        <section key={a.id} className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-slate-900">
          <strong>📣 {a.title}</strong>
          <p className="text-sm">{a.body}</p>
        </section>
      ))}
    </>
  );
}

export function SupportPanel() {
  const [rows, setRows] = useState<Ticket[]>([]);
  const [note, setNote] = useState("");
  const load = useCallback(() => helpService.tickets().then((r) => setRows(r.data)).catch((e) => setNote(describeApiError(e))), []);
  useEffect(() => void load(), [load]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await helpService.openTicket({ subject: String(data.get("subject")), message: String(data.get("message")) });
      form.reset();
      setNote("Sent. The reply will appear here.");
      await load();
    } catch (e) {
      setNote(describeApiError(e));
    }
  }

  return (
    <>
      <form className="card space-y-3" onSubmit={send}>
        <h2>Contact support</h2>
        <input className={field} name="subject" placeholder="Subject" maxLength={120} required />
        <textarea className={field} name="message" placeholder="How can we help? Do not include passwords or keys." rows={4} maxLength={3000} required />
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Send</button>
        {note ? <p role="status">{note}</p> : null}
      </form>
      {rows.map((t) => (
        <article key={t.id} className="card space-y-1">
          <div className="row"><strong>{t.subject}</strong><span className="tag">{t.status}</span></div>
          <p>{t.message}</p>
          {t.reply ? <p className="active">Support: {t.reply}</p> : null}
        </article>
      ))}
    </>
  );
}
