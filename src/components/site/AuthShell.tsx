import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/Logo";

const points = [
  "A branded online store in minutes",
  "Stock, orders and customers in one place",
  "AI tools that work from your own shop data",
];

/** Two-panel frame shared by every sign-in and sign-up screen. */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-hero p-12 text-navy-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-grid-lines" aria-hidden="true" />
        <Link to="/" className="relative" aria-label="StoreHub home">
          <Logo tone="light" />
        </Link>
        <div className="relative">
          <p className="font-display text-4xl font-extrabold leading-tight">
            Your Business.
            <br />
            Your Online Store.
            <br />
            <span className="text-brand-gradient">Your Growth.</span>
          </p>
          <ul className="mt-8 space-y-3 text-sm text-navy-muted">
            {points.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-navy-foreground/15">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-navy-muted">© Dantechdevs Developers</p>
      </aside>

      <main className="flex flex-col justify-center px-4 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <Link to="/" className="lg:hidden" aria-label="StoreHub home">
            <Logo />
          </Link>
          <h1 className="mt-8 text-3xl font-extrabold text-navy lg:mt-0">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
        </div>
      </main>
    </div>
  );
}
