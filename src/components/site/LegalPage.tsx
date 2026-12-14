import type { ReactNode } from "react";

import { PageHero } from "./Section";
import { SiteLayout } from "./SiteLayout";

export interface LegalSection {
  heading: string;
  body: ReactNode;
}

export function LegalPage({
  title,
  description,
  updated,
  sections,
}: {
  title: string;
  description: string;
  updated: string;
  sections: LegalSection[];
}) {
  return (
    <SiteLayout>
      <PageHero eyebrow="Legal" title={title} description={description} />
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <p className="rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning-foreground">
          Draft text. This page is a starting template and must be reviewed by a qualified lawyer
          before the platform launches.
        </p>
        <p className="mt-6 text-sm text-muted-foreground">Last updated: {updated}</p>
        <div className="mt-8 space-y-10">
          {sections.map((section, index) => (
            <section key={section.heading}>
              <h2 className="text-xl font-bold text-navy">
                {index + 1}. {section.heading}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-foreground/85">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </article>
    </SiteLayout>
  );
}
