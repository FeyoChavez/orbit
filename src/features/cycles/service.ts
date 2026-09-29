import "server-only";

import { cache } from "react";

import { fromDateOnly, TEAM_KEY, toDateOnly } from "@/features/issues/domain";
import { listIssuesInCycle } from "@/features/issues/service";
import { db } from "@/lib/db";

import { cycleProgress } from "./domain";
import { CycleOverlapError } from "./errors";
import type { CreateCycleData } from "./schemas";
import type { CycleDetail, CycleSummary } from "./types";

const cycleSelect = { id: true, number: true, name: true, startsAt: true, endsAt: true } as const;

function toDates(cycle: { startsAt: Date; endsAt: Date }) {
  return { startsAt: toDateOnly(cycle.startsAt)!, endsAt: toDateOnly(cycle.endsAt)! };
}

// ─── Reads ───────────────────────────────────────────────

/** Every cycle with its progress, latest first. */
export async function listCycles(): Promise<CycleSummary[]> {
  const rows = await db.cycle.findMany({
    where: { team: { key: TEAM_KEY } },
    select: { ...cycleSelect, issues: { select: { status: true, estimate: true } } },
    orderBy: { startsAt: "desc" },
  });
  return rows.map(({ issues, ...cycle }) => ({ ...cycle, ...toDates(cycle), progress: cycleProgress(issues) }));
}

/** Deduplicated per request: the cycle page and its `generateMetadata` share one lookup. */
export const getCycle = cache(async (id: string): Promise<CycleDetail | null> => {
  const cycle = await db.cycle.findFirst({ where: { id, team: { key: TEAM_KEY } }, select: cycleSelect });
  if (!cycle) return null;
  const issues = await listIssuesInCycle(cycle.id);
  return { ...cycle, ...toDates(cycle), progress: cycleProgress(issues), issues };
});

// ─── Writes ──────────────────────────────────────────────

/**
 * Creates the team's next cycle. The team row is locked first, so concurrent creators are
 * serialized: the overlap check and `MAX(number) + 1` below can't race each other.
 */
export async function createCycle(input: CreateCycleData) {
  return db.$transaction(async (tx) => {
    const [team] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM teams WHERE key = ${TEAM_KEY} FOR UPDATE`;
    if (!team) throw new Error(`Team ${TEAM_KEY} not found`);

    const startsAt = fromDateOnly(input.startsAt)!;
    const endsAt = fromDateOnly(input.endsAt)!;

    // Same inclusive rule as `rangesOverlap` in ./domain, as a query.
    const overlapping = await tx.cycle.findFirst({
      where: { teamId: team.id, startsAt: { lte: endsAt }, endsAt: { gte: startsAt } },
      select: { name: true },
    });
    if (overlapping) throw new CycleOverlapError(overlapping.name);

    const { _max } = await tx.cycle.aggregate({ where: { teamId: team.id }, _max: { number: true } });
    return tx.cycle.create({
      data: { teamId: team.id, number: (_max.number ?? 0) + 1, name: input.name, startsAt, endsAt },
      select: { id: true, number: true, name: true },
    });
  });
}
