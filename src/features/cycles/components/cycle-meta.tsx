import { cn } from "@/lib/utils";

import { cyclePhase, daysBetween, type CyclePhase, type DateRange } from "../domain";

function phaseText(cycle: DateRange, phase: CyclePhase, today: string) {
  if (phase === "current") {
    const left = daysBetween(today, cycle.endsAt);
    return left === 0 ? "Ends today" : `${left} ${left === 1 ? "day" : "days"} left`;
  }
  if (phase === "upcoming") {
    const until = daysBetween(today, cycle.startsAt);
    return until === 1 ? "Starts tomorrow" : `Starts in ${until} days`;
  }
  return "Completed";
}

/** Current / upcoming / past, with days left or until start. Text and a dot, never color alone. */
export function CyclePhaseBadge({ cycle, today, className }: { cycle: DateRange; today: string; className?: string }) {
  const phase = cyclePhase(cycle, today);
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full border px-2 text-[11px] whitespace-nowrap",
        phase === "current"
          ? "border-brand/30 bg-brand/8 text-foreground dark:border-brand/35 dark:bg-brand/12"
          : "border-border/80 text-muted-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          phase === "current" ? "bg-brand" : phase === "upcoming" ? "border border-muted-foreground" : "bg-muted-foreground/60",
        )}
      />
      {phaseText(cycle, phase, today)}
    </span>
  );
}

/** Completed points over scope. The track is a light step of the same accent as the fill. */
export function CycleProgressBar({ percent, label, className }: { percent: number; label: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-brand/15 dark:bg-brand/20", className)}
    >
      <div
        className="h-full rounded-full bg-brand transition-[width] duration-300 ease-out"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function formatPoints(points: number) {
  return `${points} ${points === 1 ? "pt" : "pts"}`;
}
