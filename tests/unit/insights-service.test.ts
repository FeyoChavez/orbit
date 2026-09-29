import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = {
  issue: { groupBy: vi.fn(), findMany: vi.fn() },
  cycle: { findFirst: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db }));

const { getInsights } = await import("@/features/insights/service");

const now = new Date("2026-09-30T18:00:00Z"); // a Wednesday

beforeEach(() => {
  vi.clearAllMocks();
  db.issue.groupBy.mockResolvedValue([
    { status: "TODO", _count: { _all: 3 } },
    { status: "DONE", _count: { _all: 2 } },
  ]);
  db.issue.findMany.mockResolvedValue([
    { completedAt: new Date("2026-09-29T10:00:00Z") },
    { completedAt: new Date("2026-09-22T10:00:00Z") },
  ]);
  db.cycle.findFirst.mockResolvedValue(null);
});

describe("getInsights", () => {
  it("scopes every query to the team and the six-week window", async () => {
    await getInsights(now);

    expect(db.issue.groupBy).toHaveBeenCalledWith({
      by: ["status"],
      where: { team: { key: "ENG" } },
      _count: { _all: true },
    });
    expect(db.issue.findMany).toHaveBeenCalledWith({
      where: { team: { key: "ENG" }, completedAt: { gte: new Date("2026-08-24T00:00:00Z") } },
      select: { completedAt: true },
    });
    expect(db.cycle.findFirst.mock.calls[0][0].where).toEqual({
      team: { key: "ENG" },
      startsAt: { lte: new Date("2026-09-30T00:00:00Z") },
      endsAt: { gte: new Date("2026-09-30T00:00:00Z") },
    });
  });

  it("shapes status counts and weekly throughput", async () => {
    const insights = await getInsights(now);

    expect(insights.byStatus).toHaveLength(6);
    expect(insights.byStatus.find((row) => row.status === "TODO")?.count).toBe(3);
    expect(insights.throughput.map((week) => week.count)).toEqual([0, 0, 0, 0, 1, 1]);
    expect(insights.currentCycle).toBeNull();
  });

  it("reports the current cycle's points", async () => {
    db.cycle.findFirst.mockResolvedValue({
      id: "c4",
      name: "Cycle 4",
      startsAt: new Date("2026-09-28T00:00:00Z"),
      endsAt: new Date("2026-10-11T00:00:00Z"),
      issues: [
        { status: "DONE", estimate: 5 },
        { status: "IN_PROGRESS", estimate: 3 },
        { status: "CANCELED", estimate: 8 },
      ],
    });

    const { currentCycle } = await getInsights(now);

    expect(currentCycle).toMatchObject({ id: "c4", name: "Cycle 4", startsAt: "2026-09-28", endsAt: "2026-10-11" });
    expect(currentCycle?.progress).toMatchObject({ scope: 8, completed: 5, percent: 62 });
  });
});
