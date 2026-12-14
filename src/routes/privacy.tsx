import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/site/LegalPage";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: pageMeta("Privacy Policy", "How Dantechdevs StoreHub collects, uses and protects personal data."),
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      description="How we collect, use and protect personal data."
      updated="December 2026"
      sections={[
        { heading: "Who we are", body: <p>Dantechdevs StoreHub is operated by Dantechdevs Developers.</p> },
        { heading: "Data we collect", body: <p>Account details (name, email, phone), business details, the products, orders and customer records you create, payment references, and basic usage information.</p> },
        { heading: "How we use it", body: <p>To provide and secure the service, process subscriptions, power the reports and AI tools for your own business, and contact you about your account.</p> },
        { heading: "Your customers' data", body: <p>Each business's customer data is kept separate and is used only to run that business's store. The business decides how it is used, within the law.</p> },
        { heading: "Sharing", body: <p>We share data only with providers needed to run the service, such as payment gateways, and when the law requires it. We do not sell personal data.</p> },
        { heading: "Your rights", body: <p>You may ask to see, correct or delete your personal data, in line with applicable law including the Kenya Data Protection Act, 2019.</p> },
        { heading: "Contact", body: <p>Privacy questions can be sent to dantechdevs@gmail.com.</p> },
      ]}
    />
  );
}
