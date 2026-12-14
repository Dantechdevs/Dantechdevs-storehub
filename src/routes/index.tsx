import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Quote, Sparkles } from "lucide-react";

import { CtaBand } from "@/components/site/CtaBand";
import { FaqList } from "@/components/site/FaqList";
import { FeatureCard } from "@/components/site/FeatureCard";
import { PricingCards } from "@/components/site/PricingCards";
import { AiPreview, DashboardPreview, StorefrontPreview } from "@/components/site/ProductPreviews";
import { SampleBadge } from "@/components/site/SampleBadge";
import { Section, SectionHeading } from "@/components/site/Section";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { aiCapabilities, coreFeatures, testimonials } from "@/data/marketing";
import { pageMeta } from "@/lib/seo";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "Your Business. Your Online Store. Your Growth.",
      "Launch a branded online store, take mobile money and card payments, manage stock and orders, and grow with built-in AI. Built for businesses in Kenya and across Africa.",
    ),
  }),
  component: Index,
});

function Index() {
  return (
    <SiteLayout>
      <div className="relative overflow-hidden bg-hero text-navy-foreground">
        <div className="absolute inset-0 bg-grid-lines" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-navy-foreground/20 bg-navy-foreground/10 px-3 py-1 text-xs font-medium text-navy-muted">
              <Sparkles className="size-3.5" aria-hidden="true" />
              E-commerce for African businesses, with AI built in
            </p>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] sm:text-6xl">
              Your Business. Your Online Store.{" "}
              <span className="text-brand-gradient">Your Growth.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-navy-muted sm:text-lg">
              Dantechdevs StoreHub gives your business its own online store, with payments, stock,
              orders and customers in one place, and an AI assistant that knows your shop.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="xl" variant="gradient">
                <Link to="/register">
                  Open your store <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="xl" variant="onDark">
                <Link to="/features">See how it works</Link>
              </Button>
            </div>
          </div>
          <div className="mx-auto mt-14 max-w-5xl translate-y-10">
            <DashboardPreview />
          </div>
        </div>
      </div>

      <Section className="pt-28 sm:pt-32">
        <SectionHeading
          eyebrow="Features"
          title="Everything a shop needs to sell online"
          description="One platform from the first product photo to the delivered order."
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {coreFeatures.map((feature) => (
            <FeatureCard key={feature.title} feature={feature} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <Button asChild variant="outline" size="lg">
            <Link to="/features">
              All features <ArrowRight />
            </Link>
          </Button>
        </div>
      </Section>

      <Section className="bg-card">
        <SectionHeading
          eyebrow="Inside the product"
          title="A look at StoreHub"
          description="Your dashboard, your customers' storefront and your AI assistant."
        />
        <Tabs defaultValue="dashboard" className="mt-10">
          <TabsList className="mx-auto flex h-auto w-fit flex-wrap justify-center">
            <TabsTrigger value="dashboard">Owner dashboard</TabsTrigger>
            <TabsTrigger value="storefront">Customer storefront</TabsTrigger>
            <TabsTrigger value="ai">AI Assistant</TabsTrigger>
          </TabsList>
          <div className="mx-auto mt-8 max-w-5xl">
            <TabsContent value="dashboard">
              <DashboardPreview />
            </TabsContent>
            <TabsContent value="storefront">
              <StorefrontPreview />
            </TabsContent>
            <TabsContent value="ai">
              <AiPreview />
            </TabsContent>
          </div>
        </Tabs>
      </Section>

      <Section>
        <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.2fr]">
          <div className="lg:sticky lg:top-24">
            <SectionHeading
              align="left"
              eyebrow="AI capabilities"
              title="An assistant that knows your shop"
              description="StoreHub's AI tools work from your own products, sales and stock, so the answers are about your business, not business in general."
            />
            <Button asChild variant="gradient" size="lg" className="mt-8">
              <Link to="/features">Explore the AI tools</Link>
            </Button>
          </div>
          <ul className="space-y-4">
            {aiCapabilities.map((item) => (
              <li
                key={item.title}
                className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-2xl border bg-card p-5 shadow-card"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-gradient text-primary-foreground">
                  <item.icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-navy">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section className="bg-card">
        <SectionHeading
          eyebrow="Pricing"
          title="A package for every stage"
          description="Start small and change your plan whenever the business grows."
        />
        <div className="mt-14">
          <PricingCards />
        </div>
      </Section>

      <Section>
        <SectionHeading eyebrow="Testimonials" title="What shop owners say" />
        <div className="mt-4 flex justify-center">
          <SampleBadge label="Sample testimonials" />
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {testimonials.map((item) => (
            <figure key={item.name} className="flex flex-col rounded-2xl border bg-card p-6 shadow-card">
              <Quote className="size-6 text-primary/40" aria-hidden="true" />
              <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-foreground">
                {item.quote}
              </blockquote>
              <figcaption className="mt-6 border-t pt-4">
                <p className="text-sm font-semibold text-navy">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.role}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section className="bg-card">
        <SectionHeading eyebrow="FAQ" title="Frequently asked questions" />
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
