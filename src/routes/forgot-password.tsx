import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthShell } from "@/components/site/AuthShell";
import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { accountService } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: pageMeta("Forgot password", "Get a link to reset your Dantechdevs StoreHub password.") }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { state, fieldErrors, submit, isSubmitting } = useApiSubmit();
  const [email, setEmail] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    // The server gives the same answer whether or not the email has an account.
    await submit(
      () => accountService.forgotPassword(email),
      "If that email has an account, a reset link is on its way. It works for 60 minutes.",
    );
  }

  return (
    <AuthShell
      title="Forgot your password?"
      description="Enter your email and we will send you a link to choose a new one."
      footer={
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Back to log in
        </Link>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={fieldErrors["email"] ? true : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {fieldErrors["email"]?.[0] ? <p className="text-xs text-destructive">{fieldErrors["email"][0]}</p> : null}
        </div>
        <FormNotice state={state} />
        <Button type="submit" variant="gradient" size="xl" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send reset link"}
        </Button>
      </form>
    </AuthShell>
  );
}
