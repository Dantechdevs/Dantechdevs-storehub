import { createFileRoute, Link } from "@tanstack/react-router";

import { AuthShell } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/email-verified")({
  head: () => ({ meta: pageMeta("Email verified", "Your email address is confirmed.") }),
  component: EmailVerifiedPage,
});

function EmailVerifiedPage() {
  return (
    <AuthShell
      title="Email verified"
      description="Thank you. Your email address is confirmed."
      footer={<>You can close this page or carry on below.</>}
    >
      <Button asChild variant="gradient" size="xl" className="w-full">
        <Link to="/dashboard">Go to my dashboard</Link>
      </Button>
    </AuthShell>
  );
}
