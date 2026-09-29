import "server-only";

import { cycleProgress, todayUtc, type CycleProgress } from "@/features/cycles/domain";
import { fromDateOnly, TEAM_KEY, toDateOnly } from "@/features/issues/domain";
import { db } from "@/lib/db";

import {
  countsByStatus,
  throughputWindowStart,
  weeklyThroughput,
  type StatusCount,
  type ThroughputWeek,
} from "./domain";

export type Insights = {
  byStatus: StatusCount[];
  throughput: ThroughputWeek[];
  currentCycle: { id: string; name: string; startsAt: string; endsAt: string; progress: CycleProgress } | null;
};

/** Everything the insights dashboard shows (FR-16), in three independent queries. */
export async function getInsights(now: Date = new Date()): Promise<Insights> {
  const team = { key: TEAM_KEY };
  const today = fromDateOnly(todayUtc(now))!;

  const [statusRows, completed, cycle] = await Promise.all([
    db.issue.groupBy({ by: ["status"], where: { team }, _count: { _all: true } }),
    // completedAt is set only while an issue is Done (FR-04), so reopened issues drop out.
    db.issue.findMany({
      where: { team, completedAt: { gte: throughputWindowStart(now) } },
      select: { completedAt: true },
    }),
    // Cycles never overlap, so at most one contains today.
    db.cycle.findFirst({
      where: { team, startsAt: { lte: today }, endsAt: { gte: today } },
      select: {
        id: true,
        name: true,
        startsAt: true,
        endsAt: true,
        issues: { select: { status: true, estimate: true } },
      },
    }),
  ]);

  return {
    byStatus: countsByStatus(statusRows.map((row) => ({ status: row.status, count: row._count._all }))),
    throughput: weeklyThroughput(
      completed.flatMap((issue) => (issue.completedAt ? [issue.completedAt] : [])),
      now,
    ),
    currentCycle: cycle && {
      id: cycle.id,
      name: cycle.name,
      startsAt: toDateOnly(cycle.startsAt)!,
      endsAt: toDateOnly(cycle.endsAt)!,
      progress: cycleProgress(cycle.issues),
    },
  };
}
