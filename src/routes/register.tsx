import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthShell } from "@/components/site/AuthShell";
import { FormNotice } from "@/components/site/FormNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { authService } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: pageMeta("Create your account", "Register your business on Dantechdevs StoreHub and open your online store."),
  }),
  component: RegisterPage,
});

const fields = [
  { key: "name", label: "Your name", type: "text", autoComplete: "name" },
  { key: "business_name", label: "Business name", type: "text", autoComplete: "organization" },
  { key: "email", label: "Email", type: "email", autoComplete: "email" },
  { key: "phone", label: "Phone number", type: "tel", autoComplete: "tel" },
  { key: "password", label: "Password", type: "password", autoComplete: "new-password" },
  { key: "password_confirmation", label: "Confirm password", type: "password", autoComplete: "new-password" },
] as const;

type FieldKey = (typeof fields)[number]["key"];

function RegisterPage() {
  const navigate = useNavigate();
  const { state, fieldErrors, submit, isSubmitting } = useApiSubmit();
  const [form, setForm] = useState<Record<FieldKey, string>>({
    name: "",
    business_name: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
  });
  const [mismatch, setMismatch] = useState(false);
  const [types, setTypes] = useState<{ key: string; label: string }[]>([]);
  const [type, setType] = useState("");
  const [typesFailed, setTypesFailed] = useState(false);

  useEffect(() => {
    authService.businessTypes().then((r) => setTypes(r.data)).catch(() => setTypesFailed(true));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const differs = form.password !== form.password_confirmation;
    setMismatch(differs);
    if (differs) return;
    const session = await submit(() => authService.register({ ...form, business_type: type }), "Your account has been created.");
    if (session) await navigate({ to: "/dashboard" });
  }

  return (
    <AuthShell
      title="Create your account"
      description="Register your business and open your online store."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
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
                type={field.type}
                autoComplete={field.autoComplete}
                required
                minLength={field.type === "password" ? 8 : undefined}
                aria-invalid={error ? true : undefined}
                value={form[field.key]}
                onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
              />
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
            </div>
          );
        })}
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="business_type">Business type</Label>
          <select id="business_type" required value={type} onChange={(e) => setType(e.target.value)}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="" disabled>Choose your type of business</option>
            {types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
          {typesFailed ? <p className="text-xs text-destructive">The list could not be loaded. Check the server is running, then refresh.</p> : null}
          {fieldErrors["business_type"]?.[0] ? <p className="text-xs text-destructive">{fieldErrors["business_type"][0]}</p> : null}
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          By creating an account you agree to our{" "}
          <Link to="/terms" className="text-primary hover:underline">
            Terms and Conditions
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="text-primary hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="sm:col-span-2">
          <FormNotice state={state} />
        </div>
        <Button type="submit" variant="gradient" size="xl" className="w-full sm:col-span-2" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
