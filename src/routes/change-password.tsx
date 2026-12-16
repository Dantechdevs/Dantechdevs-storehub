import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthShell } from "@/components/site/AuthShell";
import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { accountService, authService, getAuthToken } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/change-password")({
  head: () => ({ meta: pageMeta("Change your password", "Choose your own password for Dantechdevs StoreHub.") }),
  component: ChangePasswordPage,
});

function ChangePasswordPage() {
  const navigate = useNavigate();
  const { state, fieldErrors, submit, isSubmitting } = useApiSubmit();
  const [form, setForm] = useState({ current_password: "", password: "", password_confirmation: "" });
  const [mismatch, setMismatch] = useState(false);

  // Only a signed-in person can change a password.
  useEffect(() => {
    if (getAuthToken() === null) void navigate({ to: "/login" });
  }, [navigate]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const differs = form.password !== form.password_confirmation;
    setMismatch(differs);
    if (differs) return;
    const done = await submit(() => accountService.changePassword(form), "Your password has been changed.");
    if (done) await navigate({ to: "/dashboard" });
  }

  async function onLogOut() {
    await authService.logout();
    await navigate({ to: "/login" });
  }

  const fields = [
    { key: "current_password", label: "Current password (the one you were given)", autoComplete: "current-password" },
    { key: "password", label: "New password", autoComplete: "new-password" },
    { key: "password_confirmation", label: "Confirm new password", autoComplete: "new-password" },
  ] as const;

  return (
    <AuthShell
      title="Choose your own password"
      description="The password you were given was set by someone else. Replace it with one only you know."
      footer={
        <button type="button" onClick={() => void onLogOut()} className="font-semibold text-primary hover:underline">
          Log out
        </button>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {fields.map((field) => {
          const error =
            field.key === "password_confirmation" && mismatch
              ? "The two passwords do not match."
              : fieldErrors[field.key]?.[0];
          return (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={field.key}>{field.label}</Label>
              <Input
                id={field.key}
                type="password"
                autoComplete={field.autoComplete}
                required
                minLength={field.key === "current_password" ? undefined : 8}
                aria-invalid={error ? true : undefined}
                value={form[field.key]}
                onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
              />
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
            </div>
          );
        })}
        <FormNotice state={state} />
        <Button type="submit" variant="gradient" size="xl" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Change password"}
        </Button>
      </form>
    </AuthShell>
  );
}
