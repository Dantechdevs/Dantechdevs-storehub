import { useCallback, useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeApiError, type Paginated } from "@/lib/api";
import { supplierService, type Supplier } from "@/lib/api/services/suppliers";

const empty = { name: "", phone: "", email: "", address: "", notes: "" };
const fields = [
  ["name", "Supplier name", "text"], ["phone", "Phone", "tel"], ["email", "Email", "email"],
  ["address", "Address", "text"], ["notes", "Notes", "text"],
] as const;

export function Suppliers({ canEdit }: { canEdit: boolean }) {
  const [list, setList] = useState<Paginated<Supplier> | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => supplierService.list({ page, search }).then(setList).catch((e) => setError(describeApiError(e))),
    [page, search],
  );
  useEffect(() => void load(), [load]);

  const reset = () => (setForm(empty), setEditing(null));

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await load();
      return true;
    } catch (e) {
      setError(describeApiError(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (await run(() => (editing ? supplierService.update(editing, form) : supplierService.create(form)))) reset();
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="suspended">{error}</p> : null}

      {canEdit ? (
        <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => void save(e)}>
          <h2 className="sm:col-span-2">{editing ? "Edit supplier" : "Add a supplier"}</h2>
          {fields.map(([key, label, type]) => (
            <label key={key} className="grid gap-1">{label}
              <Input type={type} value={form[key]} required={key === "name"} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Add supplier"}</Button>
            {editing ? <Button type="button" variant="outline" onClick={reset}>Cancel</Button> : null}
          </div>
        </form>
      ) : null}

      <section className="card space-y-3">
        <div className="row">
          <h2>Suppliers{list ? ` (${list.meta.total})` : ""}</h2>
          <Input className="max-w-xs" aria-label="Search suppliers" placeholder="Search by name" value={search}
            onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        </div>
        {!list && !error ? <p className="muted">Loading…</p> : null}
        {list && list.data.length === 0 ? <p className="muted">{search ? "No supplier matches that name." : "No suppliers yet."}</p> : null}
        {list?.data.length ? (
          <table>
            <thead><tr><th>Name</th><th>Contact</th><th>Address</th>{canEdit ? <th>Actions</th> : null}</tr></thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.name}</strong>{s.notes ? <span className="muted block">{s.notes}</span> : null}</td>
                  <td>{[s.phone, s.email].filter(Boolean).join(" · ") || "—"}</td>
                  <td>{s.address || "—"}</td>
                  {canEdit ? (
                    <td className="flex gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => {
                        setEditing(s.id);
                        setForm({ name: s.name, phone: s.phone ?? "", email: s.email ?? "", address: s.address ?? "", notes: s.notes ?? "" });
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}>Edit</Button>
                      <Button type="button" size="sm" variant="outline" disabled={busy}
                        onClick={() => window.confirm(`Delete ${s.name}?`) && void run(() => supplierService.remove(s.id))}>Delete</Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {list && list.meta.last_page > 1 ? (
          <div className="row">
            <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className="muted">Page {page} of {list.meta.last_page}</span>
            <Button type="button" variant="outline" disabled={page >= list.meta.last_page} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
