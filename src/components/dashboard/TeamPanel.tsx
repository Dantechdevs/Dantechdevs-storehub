import { useCallback, useEffect, useState, type FormEvent } from "react";

import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { describeApiError } from "@/lib/api";
import {
  ASSIGNABLE_ROLES,
  ROLE_LABELS,
  teamService,
  type AssignableRole,
  type TeamMember,
} from "@/lib/api/services/team";

const empty = { name: "", email: "", password: "", role: "sales_attendant" as AssignableRole };

export function TeamPanel() {
  const { state, submit, isSubmitting } = useApiSubmit();
  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(empty);

  const load = useCallback(async () => {
    try {
      setMembers((await teamService.list()).data);
      setError("");
    } catch (e) {
      setError(describeApiError(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(event: FormEvent) {
    event.preventDefault();
    const saved = await submit(() => teamService.add(form), "Team member added.");
    if (saved) {
      setForm(empty);
      await load();
    }
  }

  async function changeRole(m: TeamMember, role: AssignableRole) {
    if (await submit(() => teamService.changeRole(m.id, role), "Role updated.")) await load();
  }

  async function remove(m: TeamMember) {
    if (!window.confirm(`Remove ${m.name} from your team? Their account is kept.`)) return;
    if (await submit(() => teamService.remove(m.id), "Team member removed.")) await load();
  }

  return (
    <div className="space-y-4">
      <section className="card">
        <h2>Team</h2>
        {error ? <p role="alert" className="suspended">{error}</p> : null}
        {members === null && !error ? <p className="muted">Loading…</p> : null}
        {members?.map((m) => (
          <p key={m.id} className="row" style={{ padding: "12px 0", borderTop: "1px solid #e5e7eb", alignItems: "center" }}>
            <span>
              <strong>{m.name}</strong>
              <br />
              <span className="muted">{m.email}</span>
            </span>
            {m.role === "owner" ? (
              <span className="tag">{ROLE_LABELS["owner"]}</span>
            ) : (
              <span className="row">
                <select
                  aria-label={`Role for ${m.name}`}
                  value={m.role}
                  disabled={isSubmitting}
                  onChange={(e) => void changeRole(m, e.target.value as AssignableRole)}
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </select>
                <button type="button" disabled={isSubmitting} onClick={() => void remove(m)}>Remove</button>
              </span>
            )}
          </p>
        ))}
        {members && members.length === 0 ? <p className="muted">No team members yet.</p> : null}
      </section>

      {members !== null ? (
      <form onSubmit={add} className="card grid gap-3 sm:grid-cols-4">
        <h2 className="sm:col-span-4">Add a team member</h2>
        <Input aria-label="Name" placeholder="Name" required value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input aria-label="Email" placeholder="Email" type="email" required value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input aria-label="Temporary password" placeholder="Temporary password" type="text" minLength={8} required
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <select aria-label="Role" value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value as AssignableRole })}>
          {ASSIGNABLE_ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>
        <p className="muted sm:col-span-4">
          The person must choose their own password the first time they log in.
        </p>
        <Button type="submit" variant="gradient" disabled={isSubmitting}>Add member</Button>
        <div className="sm:col-span-4"><FormNotice state={state} /></div>
      </form>
      ) : null}
    </div>
  );
}
