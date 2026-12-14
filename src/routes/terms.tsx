import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/site/LegalPage";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: pageMeta("Terms and Conditions", "The terms for using Dantechdevs StoreHub."),
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage
      title="Terms and Conditions"
      description="The rules for using Dantechdevs StoreHub."
      updated="December 2026"
      sections={[
        { heading: "The service", body: <p>Dantechdevs StoreHub is an online platform, provided by Dantechdevs Developers, that lets businesses create and run their own online stores.</p> },
        { heading: "Your account", body: <p>You are responsible for the accuracy of your business details, for keeping your password private and for everything done through your account and by the employees you invite.</p> },
        { heading: "Subscriptions and payment", body: <p>StoreHub is paid for by subscription. Invoices are issued for each billing period. Stores with unpaid invoices may be suspended until the balance is settled.</p> },
        { heading: "Your store and your customers", body: <p>You own your products, content and customer relationships. You are responsible for the goods you sell, their delivery, refunds and compliance with the laws that apply to your business.</p> },
        { heading: "Acceptable use", body: <p>You may not use StoreHub to sell illegal goods, mislead customers or interfere with the platform or other businesses on it.</p> },
        { heading: "AI tools", body: <p>AI features produce suggestions. Review them before you rely on or publish them.</p> },
        { heading: "Suspension and termination", body: <p>You may close your account at any time. We may suspend or close accounts that break these terms.</p> },
        { heading: "Contact", body: <p>Questions about these terms can be sent to dantechdevs@gmail.com.</p> },
      ]}
    />
  );
}
