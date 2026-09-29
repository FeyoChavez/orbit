import { describe, expect, it } from "vitest";

import { countsByStatus, startOfUtcWeek, throughputWindowStart, weeklyThroughput } from "@/features/insights/domain";

// 2026-09-28 is a Monday.
const monday = new Date("2026-09-28T09:00:00Z");
const wednesday = new Date("2026-09-30T18:00:00Z");

describe("startOfUtcWeek", () => {
  it("returns Monday 00:00 UTC for any day of the week", () => {
    expect(startOfUtcWeek(monday).toISOString()).toBe("2026-09-28T00:00:00.000Z");
    expect(startOfUtcWeek(wednesday).toISOString()).toBe("2026-09-28T00:00:00.000Z");
  });

  it("puts Sunday at the end of the week, not the start", () => {
    expect(startOfUtcWeek(new Date("2026-10-04T23:59:59Z")).toISOString()).toBe("2026-09-28T00:00:00.000Z");
  });

  it("uses the UTC day, not the local one", () => {
    // Sunday 20:00 in UTC-5 is already Monday in UTC.
    expect(startOfUtcWeek(new Date("2026-09-27T20:00:00-05:00")).toISOString()).toBe("2026-09-28T00:00:00.000Z");
  });
});

describe("throughputWindowStart", () => {
  it("starts five full weeks before the current one", () => {
    expect(throughputWindowStart(wednesday).toISOString()).toBe("2026-08-24T00:00:00.000Z");
  });
});

describe("weeklyThroughput", () => {
  it("always returns six weeks, oldest first, with the current week last", () => {
    const weeks = weeklyThroughput([], wednesday);
    expect(weeks.map((week) => week.weekStart)).toEqual([
      "2026-08-24",
      "2026-08-31",
      "2026-09-07",
      "2026-09-14",
      "2026-09-21",
      "2026-09-28",
    ]);
    expect(weeks.every((week) => week.count === 0)).toBe(true);
    expect(weeks.map((week) => week.isCurrent)).toEqual([false, false, false, false, false, true]);
  });

  it("buckets completions by week, boundaries included", () => {
    const weeks = weeklyThroughput(
      [
        new Date("2026-08-24T00:00:00Z"), // first instant of the window
        new Date("2026-09-27T23:59:59Z"), // last instant of the previous week
        new Date("2026-09-28T00:00:00Z"), // first instant of the current week
        new Date("2026-09-29T12:00:00Z"),
      ],
      wednesday,
    );
    expect(weeks.map((week) => week.count)).toEqual([1, 0, 0, 0, 1, 2]);
  });

  it("ignores completions outside the window", () => {
    const weeks = weeklyThroughput(
      [new Date("2026-08-23T23:59:59Z"), new Date("2026-10-05T00:00:00Z")],
      wednesday,
    );
    expect(weeks.reduce((sum, week) => sum + week.count, 0)).toBe(0);
  });
});

describe("countsByStatus", () => {
  it("returns every status in workflow order, filling gaps with 0", () => {
    expect(
      countsByStatus([
        { status: "DONE", count: 4 },
        { status: "TODO", count: 2 },
      ]),
    ).toEqual([
      { status: "BACKLOG", count: 0 },
      { status: "TODO", count: 2 },
      { status: "IN_PROGRESS", count: 0 },
      { status: "IN_REVIEW", count: 0 },
      { status: "DONE", count: 4 },
      { status: "CANCELED", count: 0 },
    ]);
  });
});
