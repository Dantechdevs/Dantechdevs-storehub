import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9 shrink-0", className)} aria-hidden="true">
      <defs>
        <linearGradient id="storehub-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--purple)" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#storehub-mark)" />
      <path
        d="M18 27h28l-2.4 19.2A4 4 0 0 1 39.6 50H24.4a4 4 0 0 1-4-3.8L18 27Z"
        fill="var(--primary-foreground)"
      />
      <path
        d="M25 27v-3a7 7 0 0 1 14 0v3"
        fill="none"
        stroke="var(--primary-foreground)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M26 41l5-5 4 3 5-6"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-lg font-extrabold tracking-tight",
            tone === "light" ? "text-navy-foreground" : "text-navy",
          )}
        >
          StoreHub
        </span>
        <span
          className={cn(
            "mt-1 text-[10px] font-medium uppercase tracking-[0.18em]",
            tone === "light" ? "text-navy-muted" : "text-muted-foreground",
          )}
        >
          by Dantechdevs
        </span>
      </span>
    </span>
  );
}
