import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function CtaBand() {
  return (
    <section className="px-4 pb-20 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-hero px-6 py-14 text-center text-navy-foreground shadow-elegant sm:px-12">
        <div className="absolute inset-0 bg-grid-lines" aria-hidden="true" />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl text-3xl font-extrabold sm:text-4xl">
            Open your online store this week
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-navy-muted">
            Tell us about your business, add your first products and start taking orders.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="xl" variant="gradient">
              <Link to="/register">
                Start free <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="xl" variant="onDark">
              <Link to="/contact">Talk to us</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
