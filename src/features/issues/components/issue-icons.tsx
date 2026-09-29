// Status and priority glyphs (FR-04, FR-05). Hand-drawn SVGs in Linear's visual language:
// progress rings for status, signal bars for priority. Sized by the parent via className.
import { cn } from "@/lib/utils";

import { PRIORITY_LABELS, STATUS_LABELS, type IssuePriority, type IssueStatus } from "../domain";

/** `title` overrides the accessible name; pass "" when a visible label sits next to the icon. */
type IconProps = { className?: string; title?: string };

function a11y(label: string) {
  return label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);
}

export const STATUS_COLORS: Record<IssueStatus, string> = {
  BACKLOG: "text-zinc-400 dark:text-zinc-500",
  TODO: "text-zinc-500 dark:text-zinc-400",
  IN_PROGRESS: "text-amber-500 dark:text-amber-400",
  IN_REVIEW: "text-emerald-500 dark:text-emerald-400",
  DONE: "text-brand",
  CANCELED: "text-zinc-400 dark:text-zinc-500",
};

/** Share of the ring filled for in-flight statuses. */
const PROGRESS: Partial<Record<IssueStatus, number>> = { IN_PROGRESS: 0.5, IN_REVIEW: 0.75 };

export function StatusIcon({ status, className, title }: IconProps & { status: IssueStatus }) {
  const label = title ?? STATUS_LABELS[status];
  const common = {
    viewBox: "0 0 14 14",
    fill: "none",
    ...a11y(label),
    className: cn("size-3.5 shrink-0", STATUS_COLORS[status], className),
  } as const;

  if (status === "BACKLOG") {
    return (
      <svg {...common}>
        <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="1.4 1.75" />
      </svg>
    );
  }

  if (status === "DONE" || status === "CANCELED") {
    return (
      <svg {...common}>
        <circle cx="7" cy="7" r="6.75" fill="currentColor" />
        {status === "DONE" ? (
          <path
            d="M4.4 7.2 6.2 9l3.4-3.8"
            stroke="var(--background)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path d="m4.9 4.9 4.2 4.2m0-4.2-4.2 4.2" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" />
        )}
      </svg>
    );
  }

  const progress = PROGRESS[status] ?? 0;
  // A pie wedge drawn as a thick stroke on a r=2 circle: circumference 2πr ≈ 12.566.
  const circumference = 2 * Math.PI * 2;
  return (
    <svg {...common}>
      <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
      {progress > 0 ? (
        <circle
          cx="7"
          cy="7"
          r="2"
          stroke="currentColor"
          strokeWidth="4"
          strokeDasharray={`${circumference * progress} ${circumference}`}
          transform="rotate(-90 7 7)"
        />
      ) : null}
    </svg>
  );
}

const BAR_LEVEL: Partial<Record<IssuePriority, number>> = { HIGH: 3, MEDIUM: 2, LOW: 1 };

export function PriorityIcon({ priority, className, title }: IconProps & { priority: IssuePriority }) {
  const label = title ?? PRIORITY_LABELS[priority];
  const common = {
    viewBox: "0 0 16 16",
    ...a11y(label),
    className: cn("size-4 shrink-0", className),
  } as const;

  if (priority === "URGENT") {
    return (
      <svg {...common} className={cn(common.className, "text-orange-600 dark:text-orange-500")}>
        <rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="currentColor" />
        <path d="M8 4.5v4.25" stroke="var(--background)" strokeWidth="1.75" strokeLinecap="round" />
        <circle cx="8" cy="11.25" r="1" fill="var(--background)" />
      </svg>
    );
  }

  if (priority === "NO_PRIORITY") {
    return (
      <svg {...common} className={cn(common.className, "text-muted-foreground")}>
        {[2.5, 6.75, 11].map((x) => (
          <rect key={x} x={x} y="7.25" width="2.5" height="1.5" rx="0.75" fill="currentColor" />
        ))}
      </svg>
    );
  }

  const level = BAR_LEVEL[priority] ?? 0;
  return (
    <svg {...common} className={cn(common.className, "text-foreground/80")}>
      {[0, 1, 2].map((index) => (
        <rect
          key={index}
          x={2 + index * 4.5}
          y={10 - index * 3.5}
          width="3"
          height={4 + index * 3.5}
          rx="1"
          fill="currentColor"
          opacity={index < level ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}
