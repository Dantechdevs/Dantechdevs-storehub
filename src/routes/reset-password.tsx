import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthShell } from "@/components/site/AuthShell";
import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { accountService } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  // The emailed link is /reset-password?token=...&email=...
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search["token"] === "string" ? search["token"] : "",
    email: typeof search["email"] === "string" ? search["email"] : "",
  }),
  head: () => ({ meta: pageMeta("Choose a new password", "Set a new password for your Dantechdevs StoreHub account.") }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token, email } = Route.useSearch();
  const navigate = useNavigate();
  const { state, fieldErrors, submit, isSubmitting } = useApiSubmit();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [mismatch, setMismatch] = useState(false);

  const linkBroken = token === "" || email === "";

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const differs = password !== confirmation;
    setMismatch(differs);
    if (differs) return;
    const done = await submit(
      () => accountService.resetPassword({ token, email, password, password_confirmation: confirmation }),
      "Your password has been changed. You can log in now.",
    );
    if (done) await navigate({ to: "/login" });
  }

  if (linkBroken) {
    return (
      <AuthShell
        title="This link is not complete"
        description="Open the link from your email again, or ask for a new one."
        footer={
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Back to log in
          </Link>
        }
      >
        <Button asChild variant="gradient" size="xl" className="w-full">
          <Link to="/forgot-password">Get a new link</Link>
        </Button>
      </AuthShell>
    );
  }

  const linkError = fieldErrors["email"]?.[0];
  const passwordError = mismatch ? undefined : fieldErrors["password"]?.[0];

  return (
    <AuthShell
      title="Choose a new password"
      description={`For ${email}. Use at least 8 characters.`}
      footer={
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Back to log in
        </Link>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            aria-invalid={passwordError ? true : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {passwordError ? <p className="text-xs text-destructive">{passwordError}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password_confirmation">Confirm new password</Label>
          <Input
            id="password_confirmation"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            aria-invalid={mismatch ? true : undefined}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
          {mismatch ? <p className="text-xs text-destructive">The two passwords do not match.</p> : null}
        </div>
        {linkError ? (
          <p className="text-sm text-destructive">
            {linkError}{" "}
            <Link to="/forgot-password" className="font-semibold underline">
              Get a new link
            </Link>
          </p>
        ) : null}
        <FormNotice state={state} />
        <Button type="submit" variant="gradient" size="xl" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Change password"}
        </Button>
      </form>
    </AuthShell>
  );
}
