import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthShell } from "@/components/site/AuthShell";
import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { authService } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: pageMeta("Log in", "Log in to your Dantechdevs StoreHub account.") }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { state, submit, isSubmitting } = useApiSubmit();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const session = await submit(() => authService.login({ email, password }), "You are logged in.");
    if (!session) return;
    // Staff whose first password was chosen by their employer must replace it before anything else.
    if (session.must_change_password) {
      await navigate({ to: "/change-password" });
      return;
    }
    await navigate({ to: session.is_super_admin ? "/superadmin/dashboard" : "/dashboard" });
  }

  return (
    <AuthShell
      title="Welcome back"
      description="Log in to manage your store."
      footer={
        <>
          New to StoreHub?{" "}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-xs font-semibold text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <FormNotice state={state} />
        <Button type="submit" variant="gradient" size="xl" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthShell>
  );
}
