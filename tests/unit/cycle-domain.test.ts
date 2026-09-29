import { describe, expect, it } from "vitest";

import {
  cyclePhase,
  cycleProgress,
  daysBetween,
  findCurrentCycle,
  formatCycleRange,
  rangesOverlap,
  sortCyclesByRelevance,
  todayUtc,
} from "@/features/cycles/domain";

describe("cycleProgress", () => {
  it("sums scope and completed points, and floors the percentage", () => {
    const progress = cycleProgress([
      { status: "DONE", estimate: 2 },
      { status: "IN_PROGRESS", estimate: 3 },
      { status: "TODO", estimate: 1 },
    ]);
    expect(progress).toEqual({
      scope: 6,
      completed: 2,
      percent: 33,
      issueCount: 3,
      completedCount: 1,
      unestimatedCount: 0,
    });
  });

  it("excludes canceled issues from scope and counts", () => {
    const progress = cycleProgress([
      { status: "DONE", estimate: 3 },
      { status: "CANCELED", estimate: 8 },
    ]);
    expect(progress).toMatchObject({ scope: 3, completed: 3, percent: 100, issueCount: 1 });
  });

  it("counts unestimated issues as 0 points and reports them", () => {
    const progress = cycleProgress([
      { status: "DONE", estimate: null },
      { status: "TODO", estimate: 5 },
    ]);
    expect(progress).toMatchObject({ scope: 5, completed: 0, completedCount: 1, unestimatedCount: 1 });
  });

  it("never reads 100% before every point is done", () => {
    const issues = [
      ...Array.from({ length: 199 }, () => ({ status: "DONE" as const, estimate: 1 })),
      { status: "TODO" as const, estimate: 1 },
    ];
    expect(cycleProgress(issues).percent).toBe(99);
  });

  it("is 0% for an empty cycle or one with no points", () => {
    expect(cycleProgress([]).percent).toBe(0);
    expect(cycleProgress([{ status: "DONE", estimate: 0 }]).percent).toBe(0);
  });
});

describe("cyclePhase", () => {
  const cycle = { startsAt: "2026-09-14", endsAt: "2026-09-27" };

  it("is current on the first and last day (inclusive)", () => {
    expect(cyclePhase(cycle, "2026-09-14")).toBe("current");
    expect(cyclePhase(cycle, "2026-09-20")).toBe("current");
    expect(cyclePhase(cycle, "2026-09-27")).toBe("current");
  });

  it("is upcoming before the start and past after the end", () => {
    expect(cyclePhase(cycle, "2026-09-13")).toBe("upcoming");
    expect(cyclePhase(cycle, "2026-09-28")).toBe("past");
  });
});

describe("findCurrentCycle", () => {
  const cycles = [
    { id: "c1", startsAt: "2026-08-31", endsAt: "2026-09-13" },
    { id: "c2", startsAt: "2026-09-14", endsAt: "2026-09-27" },
    { id: "c3", startsAt: "2026-09-28", endsAt: "2026-10-11" },
  ];

  it("returns the cycle that contains today", () => {
    expect(findCurrentCycle(cycles, "2026-09-28")?.id).toBe("c3");
    expect(findCurrentCycle(cycles, "2026-09-14")?.id).toBe("c2");
  });

  it("returns null between or outside cycles", () => {
    expect(findCurrentCycle(cycles, "2026-12-01")).toBeNull();
    expect(findCurrentCycle([], "2026-09-28")).toBeNull();
  });
});

describe("rangesOverlap", () => {
  const a = { startsAt: "2026-09-14", endsAt: "2026-09-27" };

  it("detects overlaps, including a shared boundary day", () => {
    expect(rangesOverlap(a, { startsAt: "2026-09-20", endsAt: "2026-10-03" })).toBe(true);
    expect(rangesOverlap(a, { startsAt: "2026-09-27", endsAt: "2026-10-10" })).toBe(true);
    expect(rangesOverlap(a, { startsAt: "2026-09-01", endsAt: "2026-09-14" })).toBe(true);
    expect(rangesOverlap(a, { startsAt: "2026-09-01", endsAt: "2026-10-31" })).toBe(true);
  });

  it("allows back-to-back cycles", () => {
    expect(rangesOverlap(a, { startsAt: "2026-09-28", endsAt: "2026-10-11" })).toBe(false);
    expect(rangesOverlap(a, { startsAt: "2026-08-31", endsAt: "2026-09-13" })).toBe(false);
  });
});

describe("sortCyclesByRelevance", () => {
  it("orders current, then upcoming soonest first, then past most recent first", () => {
    const cycles = [
      { id: "past-old", startsAt: "2026-08-03", endsAt: "2026-08-16" },
      { id: "upcoming-late", startsAt: "2026-10-26", endsAt: "2026-11-08" },
      { id: "current", startsAt: "2026-09-28", endsAt: "2026-10-11" },
      { id: "past-recent", startsAt: "2026-09-14", endsAt: "2026-09-27" },
      { id: "upcoming-soon", startsAt: "2026-10-12", endsAt: "2026-10-25" },
    ];
    const sorted = sortCyclesByRelevance(cycles, "2026-09-28");
    expect(sorted.map((cycle) => cycle.id)).toEqual([
      "current",
      "upcoming-soon",
      "upcoming-late",
      "past-recent",
      "past-old",
    ]);
    expect(sorted[0].phase).toBe("current");
  });
});

describe("formatCycleRange", () => {
  it("omits the year for a range within the current (UTC) year", () => {
    expect(formatCycleRange({ startsAt: "2026-09-28", endsAt: "2026-10-11" }, "2026-09-29")).toBe("Sep 28 – Oct 11");
  });

  it("shows the year on the end date for a range in another year", () => {
    expect(formatCycleRange({ startsAt: "2027-01-04", endsAt: "2027-01-17" }, "2026-12-31")).toBe("Jan 4 – Jan 17, 2027");
  });

  it("shows both years for a range that spans New Year", () => {
    expect(formatCycleRange({ startsAt: "2026-12-28", endsAt: "2027-01-10" }, "2026-12-30")).toBe(
      "Dec 28, 2026 – Jan 10, 2027",
    );
  });
});

describe("dates", () => {
  it("counts whole days between calendar dates", () => {
    expect(daysBetween("2026-09-28", "2026-10-11")).toBe(13);
    expect(daysBetween("2026-09-28", "2026-09-28")).toBe(0);
    expect(daysBetween("2026-10-01", "2026-09-28")).toBe(-3);
    expect(daysBetween("2026-03-01", "2026-03-31")).toBe(30); // no DST drift: UTC
  });

  it("takes today's date in UTC", () => {
    expect(todayUtc(new Date("2026-09-28T23:30:00-05:00"))).toBe("2026-09-29");
    expect(todayUtc(new Date("2026-09-28T00:00:00Z"))).toBe("2026-09-28");
  });
});
