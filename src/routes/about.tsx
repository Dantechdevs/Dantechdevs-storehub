import { createFileRoute } from "@tanstack/react-router";
import { Compass, HeartHandshake, Rocket } from "lucide-react";

import { CtaBand } from "@/components/site/CtaBand";
import { PageHero, Section, SectionHeading } from "@/components/site/Section";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: pageMeta(
      "About Us",
      "Dantechdevs Developers builds StoreHub, the e-commerce platform for businesses in Kenya and across Africa.",
    ),
  }),
  component: AboutPage,
});

const values = [
  {
    icon: Compass,
    title: "Built for how Africa trades",
    text: "Mobile money first, phones first, and prices in local currency.",
  },
  {
    icon: HeartHandshake,
    title: "Simple enough for any shop",
    text: "If you can run a shop, you can run it on StoreHub. No technical skills needed.",
  },
  {
    icon: Rocket,
    title: "Growth you can measure",
    text: "Clear numbers and AI advice, so every decision starts from what your shop is really doing.",
  },
];

function AboutPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="About us"
        title="Helping African businesses sell online"
        description="StoreHub is made by Dantechdevs Developers. We start in Kenya and are expanding across Africa."
      />
      <Section>
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading align="left" eyebrow="Our mission" title="Your Business. Your Online Store. Your Growth." />
            <p className="mt-6 leading-relaxed text-muted-foreground">
              Many good businesses still sell through notebooks, chat messages and memory. StoreHub
              gives each of them a proper online store and the tools big retailers rely on: stock
              control, order tracking, customer records, reports and AI.
            </p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Every business on StoreHub gets its own store, its own brand and its own private
              data, on one shared platform that keeps improving for everyone.
            </p>
          </div>
          <ul className="space-y-4">
            {values.map((value) => (
              <li
                key={value.title}
                className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-2xl border bg-card p-5 shadow-card"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <value.icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-bold text-navy">{value.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{value.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
