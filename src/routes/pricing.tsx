import { createFileRoute } from "@tanstack/react-router";

import { CtaBand } from "@/components/site/CtaBand";
import { FaqList } from "@/components/site/FaqList";
import { PricingCards } from "@/components/site/PricingCards";
import { PageHero, Section, SectionHeading } from "@/components/site/Section";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: pageMeta(
      "Pricing",
      "StoreHub subscription packages in Kenyan shillings. Start small and upgrade as your business grows.",
    ),
  }),
  component: PricingPage,
});

function PricingPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Pricing"
        title="Simple monthly packages"
        description="Pay monthly in Kenyan shillings. Upgrade or downgrade whenever you need."
      />
      <Section>
        <PricingCards />
      </Section>
      <Section className="bg-card">
        <SectionHeading eyebrow="FAQ" title="Questions about plans" />
        <div className="mt-10">
          <FaqList />
        </div>
      </Section>
      <div className="pt-20">
        <CtaBand />
      </div>
    </SiteLayout>
  );
}
