// Pure cycle rules: progress math, which cycle is current, and date ranges (FR-11).
// No Prisma or server-only imports, so this module is unit tested and safe in client components.
// Calendar dates are YYYY-MM-DD strings, which compare correctly as plain strings.
import { format, parseISO } from "date-fns";

import type { IssueStatus } from "@/features/issues/domain";

export type CycleProgress = {
  /** Points of every issue in the cycle except canceled ones. */
  scope: number;
  /** Points of the cycle's done issues. */
  completed: number;
  /** completed / scope, 0–100, rounded down so 99.6% never reads as done. */
  percent: number;
  /** Issues counted in scope (canceled excluded). */
  issueCount: number;
  completedCount: number;
  /** Issues in scope without an estimate: they count as 0 points. */
  unestimatedCount: number;
};

export function cycleProgress(issues: readonly { status: IssueStatus; estimate: number | null }[]): CycleProgress {
  const progress = { scope: 0, completed: 0, percent: 0, issueCount: 0, completedCount: 0, unestimatedCount: 0 };
  for (const issue of issues) {
    if (issue.status === "CANCELED") continue;
    const points = issue.estimate ?? 0;
    progress.issueCount += 1;
    progress.scope += points;
    if (issue.estimate === null) progress.unestimatedCount += 1;
    if (issue.status === "DONE") {
      progress.completedCount += 1;
      progress.completed += points;
    }
  }
  progress.percent = progress.scope === 0 ? 0 : Math.floor((progress.completed / progress.scope) * 100);
  return progress;
}

export type DateRange = { startsAt: string; endsAt: string };

export type CyclePhase = "current" | "upcoming" | "past";

/** Both ends inclusive: a cycle is current on its first and its last day. */
export function cyclePhase(cycle: DateRange, today: string): CyclePhase {
  if (today < cycle.startsAt) return "upcoming";
  if (today > cycle.endsAt) return "past";
  return "current";
}

/** The cycle that contains `today`. Cycles never overlap (see `rangesOverlap`), so there is at most one. */
export function findCurrentCycle<T extends DateRange>(cycles: readonly T[], today: string): T | null {
  return cycles.find((cycle) => cyclePhase(cycle, today) === "current") ?? null;
}

const PHASE_RANK: Record<CyclePhase, number> = { current: 0, upcoming: 1, past: 2 };

/** Current first, then upcoming (soonest first), then past (most recent first). Each tagged with its phase. */
export function sortCyclesByRelevance<T extends DateRange>(
  cycles: readonly T[],
  today: string,
): (T & { phase: CyclePhase })[] {
  return cycles
    .map((cycle) => ({ ...cycle, phase: cyclePhase(cycle, today) }))
    .sort((a, b) => {
      if (a.phase !== b.phase) return PHASE_RANK[a.phase] - PHASE_RANK[b.phase];
      return a.phase === "upcoming" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt);
    });
}

/** Inclusive on both ends: a cycle ending on the 14th and one starting on the 14th overlap. */
export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  return a.startsAt <= b.endsAt && b.startsAt <= a.endsAt;
}

const DAY_MS = 86_400_000;

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Today's calendar date in UTC — the reference the whole app uses for cycles and weeks. */
export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * "Sep 15 – Sep 28", with years only when the range spans two years or isn't in this year.
 * `today` (UTC, from the server) decides "this year", so server and client render the same text.
 */
export function formatCycleRange({ startsAt, endsAt }: DateRange, today: string) {
  const sameYear = startsAt.slice(0, 4) === endsAt.slice(0, 4);
  const thisYear = endsAt.slice(0, 4) === today.slice(0, 4);
  const withYear = !sameYear || !thisYear;
  return `${format(parseISO(startsAt), sameYear ? "MMM d" : "MMM d, yyyy")} – ${format(parseISO(endsAt), withYear ? "MMM d, yyyy" : "MMM d")}`;
}
