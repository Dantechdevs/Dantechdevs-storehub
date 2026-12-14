import { CheckCircle2, FlaskConical, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

export type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success"; message: string }
  | { status: "not-connected"; message: string }
  | { status: "error"; message: string };

/** Tells the person honestly what happened to their form: sent, not sent, or failed. */
export function FormNotice({ state }: { state: SubmitState }) {
  if (state.status === "idle" || state.status === "submitting") return null;

  const styles = {
    success: { box: "border-success/30 bg-success-soft text-foreground", Icon: CheckCircle2, icon: "text-success" },
    "not-connected": {
      box: "border-warning/40 bg-warning-soft text-warning-foreground",
      Icon: FlaskConical,
      icon: "text-warning-foreground",
    },
    error: { box: "border-destructive/30 bg-destructive-soft text-foreground", Icon: TriangleAlert, icon: "text-destructive" },
  }[state.status];

  return (
    <div
      role={state.status === "success" ? "status" : "alert"}
      className={cn("flex gap-3 rounded-xl border p-4 text-sm leading-relaxed", styles.box)}
    >
      <styles.Icon className={cn("mt-0.5 size-4 shrink-0", styles.icon)} aria-hidden="true" />
      <p>{state.message}</p>
    </div>
  );
}
