import { createFileRoute } from "@tanstack/react-router";

import { CtaBand } from "@/components/site/CtaBand";
import { FeatureCard } from "@/components/site/FeatureCard";
import { AiPreview } from "@/components/site/ProductPreviews";
import { PageHero, Section, SectionHeading } from "@/components/site/Section";
import { SiteLayout } from "@/components/site/SiteLayout";
import { aiCapabilities, coreFeatures, moreFeatures } from "@/data/marketing";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: pageMeta(
      "Features",
      "Branded storefront, local payments, inventory, orders, customers, reports and five AI tools: everything StoreHub gives your business.",
    ),
  }),
  component: FeaturesPage,
});

function FeaturesPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Features"
        title="One platform to run and grow your shop"
        description="From your first product to your thousandth order, StoreHub keeps selling, stock and customers in one place."
      />
      <Section>
        <SectionHeading eyebrow="Sell" title="The essentials, done properly" />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[...coreFeatures, ...moreFeatures].map((feature) => (
            <FeatureCard key={feature.title} feature={feature} />
          ))}
        </div>
      </Section>
      <Section className="bg-card">
        <SectionHeading
          eyebrow="AI"
          title="Five AI tools, one conversation away"
          description="Each tool works from your own shop data."
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {aiCapabilities.map((feature) => (
            <FeatureCard key={feature.title} feature={feature} />
          ))}
        </div>
        <div className="mx-auto mt-12 max-w-4xl">
          <AiPreview />
        </div>
      </Section>
      <div className="pt-20">
        <CtaBand />
      </div>
    </SiteLayout>
  );
}
