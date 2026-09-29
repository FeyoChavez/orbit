// Pure insights math (FR-16). No Prisma or server-only imports, so it is unit tested directly.
// Weeks run Monday–Sunday in UTC, the same calendar reference cycles use.
import { STATUS_ORDER, type IssueStatus } from "@/features/issues/domain";

export const THROUGHPUT_WEEKS = 6;

const DAY_MS = 86_400_000;

/** Monday 00:00 UTC of the week that contains `date`. */
export function startOfUtcWeek(date: Date): Date {
  const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysSinceMonday = (date.getUTCDay() + 6) % 7; // getUTCDay: Sunday = 0
  return new Date(midnight - daysSinceMonday * DAY_MS);
}

/** Start of the oldest week in the window: the current week plus the `weeks - 1` before it. */
export function throughputWindowStart(now: Date, weeks: number = THROUGHPUT_WEEKS): Date {
  return new Date(startOfUtcWeek(now).getTime() - (weeks - 1) * 7 * DAY_MS);
}

export type ThroughputWeek = {
  /** Monday of the week, YYYY-MM-DD. */
  weekStart: string;
  count: number;
  /** The week containing `now`: still in progress. */
  isCurrent: boolean;
};

/**
 * Issues completed per week, oldest first, always `weeks` entries (empty weeks count 0).
 * Completions outside the window are ignored. The current week is included, unfinished.
 */
export function weeklyThroughput(completedAts: readonly Date[], now: Date, weeks: number = THROUGHPUT_WEEKS): ThroughputWeek[] {
  const start = throughputWindowStart(now, weeks).getTime();
  const counts = new Array<number>(weeks).fill(0);
  for (const completedAt of completedAts) {
    const index = Math.floor((completedAt.getTime() - start) / (7 * DAY_MS));
    if (index >= 0 && index < weeks) counts[index] += 1;
  }
  return counts.map((count, index) => ({
    weekStart: new Date(start + index * 7 * DAY_MS).toISOString().slice(0, 10),
    count,
    isCurrent: index === weeks - 1,
  }));
}

export type StatusCount = { status: IssueStatus; count: number };

/** One entry per status in workflow order, including statuses with no issues. */
export function countsByStatus(rows: readonly StatusCount[]): StatusCount[] {
  const byStatus = new Map(rows.map((row) => [row.status, row.count]));
  return STATUS_ORDER.map((status) => ({ status, count: byStatus.get(status) ?? 0 }));
}
