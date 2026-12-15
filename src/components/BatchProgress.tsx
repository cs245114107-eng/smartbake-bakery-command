import { Check, ClipboardList, Flame } from "lucide-react";

import type { BatchStatus } from "@/data/types";
import { cn } from "@/lib/utils";

const steps: { status: BatchStatus; icon: typeof Check }[] = [
  { status: "Planned", icon: ClipboardList },
  { status: "In Progress", icon: Flame },
  { status: "Completed", icon: Check },
];

/** Visual batch tracker: Planned -> In Progress (oven) -> Completed. */
export function BatchProgress({ status, compact }: { status: BatchStatus; compact?: boolean }) {
  const current = steps.findIndex((s) => s.status === status);
  return (
    <div
      className={cn("flex items-center", compact ? "w-28" : "w-40")}
      role="img"
      aria-label={`Batch progress: ${status}`}
    >
      {steps.map((step, i) => {
        const done = i <= current;
        const Icon = step.icon;
        return (
          <div key={step.status} className={cn("flex items-center", i > 0 && "flex-1")}>
            {i > 0 && (
              <span
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  i < current || (i === current && status === "Completed")
                    ? "bg-success"
                    : i === current
                      ? "bg-oven-stripes"
                      : "bg-secondary",
                )}
              />
            )}
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full",
                !done && "bg-secondary text-muted-foreground",
                done && status === "Completed" && "bg-success text-primary-foreground",
                done && status !== "Completed" && "bg-orange text-primary-foreground",
              )}
            >
              <Icon className="size-3.5" />
            </span>
          </div>
        );
      })}
    </div>
  );
}
