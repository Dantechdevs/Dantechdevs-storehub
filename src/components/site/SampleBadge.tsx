import { FlaskConical } from "lucide-react";

import { cn } from "@/lib/utils";

/** Marks anything on screen that is sample data rather than live business data. */
export function SampleBadge({
  label = "Sample data",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning-foreground",
        className,
      )}
    >
      <FlaskConical className="size-3" aria-hidden="true" />
      {label}
    </span>
  );
}
