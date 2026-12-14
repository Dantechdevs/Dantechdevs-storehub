import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatKes, plans } from "@/data/marketing";
import { cn } from "@/lib/utils";

import { SampleBadge } from "./SampleBadge";

export function PricingCards() {
  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.id}
            className={cn(
              "relative flex flex-col rounded-2xl border bg-card p-7 shadow-card",
              plan.highlighted && "border-primary shadow-elegant lg:-translate-y-3",
            )}
          >
            {plan.highlighted ? (
              <span className="absolute -top-3 left-7 rounded-full bg-brand-gradient px-3 py-1 text-xs font-semibold text-primary-foreground">
                Most popular
              </span>
            ) : null}
            <h3 className="text-xl font-bold text-navy">{plan.name}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{plan.summary}</p>
            <p className="mt-6 flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-extrabold text-navy">
                {formatKes(plan.price)}
              </span>
              <span className="text-sm text-muted-foreground">/ month</span>
            </p>
            <ul className="mt-6 flex-1 space-y-3 text-sm">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button
              asChild
              size="xl"
              variant={plan.highlighted ? "gradient" : "outline"}
              className="mt-8 w-full"
            >
              <Link to="/register">Choose {plan.name}</Link>
            </Button>
          </article>
        ))}
      </div>
      <p className="mt-8 flex flex-wrap items-center justify-center gap-2 text-center text-sm text-muted-foreground">
        <SampleBadge label="Sample pricing" />
        Packages and prices shown are illustrative and will be confirmed before launch.
      </p>
    </div>
  );
}
