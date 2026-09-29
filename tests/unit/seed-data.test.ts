import { describe, expect, it } from "vitest";

import { cyclePhase, rangesOverlap } from "@/features/cycles/domain";
import { startOfUtcWeek } from "@/features/insights/domain";
import { ESTIMATE_OPTIONS, PRIORITY_ORDER, STATUS_ORDER } from "@/features/issues/domain";

import { buildSeedPlan, LABELS, MEMBERS, type IssuePlan } from "../../prisma/seed-data";

// ENG-53's definitions (requirements §4), restated here so the seed is checked against the spec,
// not against an implementation that doesn't exist yet.
function isOverdue(issue: IssuePlan, today: string) {
  return issue.dueDate !== null && issue.dueDate < today && issue.status !== "DONE" && issue.status !== "CANCELED";
}
function isAtRisk(issue: IssuePlan, today: string, inTwoDays: string) {
  return (
    issue.dueDate !== null &&
    issue.dueDate >= today &&
    issue.dueDate <= inTwoDays &&
    !["IN_REVIEW", "DONE", "CANCELED"].includes(issue.status)
  );
}
function plusDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

// Just after midnight (a Monday, the start of an Insights week, and a Tuesday), midday and just
// before midnight UTC: the plan must hold at any time of day.
const RUN_TIMES = ["2026-09-28T00:00:30Z", "2026-09-29T00:00:30Z", "2026-09-29T12:00:00Z", "2026-12-31T23:59:30Z"].map((iso) => new Date(iso));

describe.each(RUN_TIMES)("buildSeedPlan at %s", (now) => {
  const plan = buildSeedPlan(now);
  const byNumber = new Map(plan.issues.map((issue) => [issue.n, issue]));

  it("numbers ENG-1 to ENG-53 in order, with no gaps", () => {
    expect(plan.issues.map((issue) => issue.identifier)).toEqual(
      Array.from({ length: 53 }, (_, index) => `ENG-${index + 1}`),
    );
  });

  it("keeps about 4 open issues overdue and 3 at risk, across statuses and assignees", () => {
    const overdue = plan.issues.filter((issue) => isOverdue(issue, plan.today));
    const atRisk = plan.issues.filter((issue) => isAtRisk(issue, plan.today, plusDays(plan.today, 2)));

    expect(overdue).toHaveLength(4);
    expect(atRisk).toHaveLength(3);
    expect(new Set(overdue.map((issue) => issue.status)).size).toBeGreaterThan(1);
    expect(new Set(overdue.map((issue) => issue.assignee)).size).toBeGreaterThan(1);
    expect(new Set(atRisk.map((issue) => issue.assignee)).size).toBeGreaterThan(1);
  });

  it("completes some issues in the current week, so Insights never shows an empty week", () => {
    const weekStart = startOfUtcWeek(now).getTime();
    const thisWeek = plan.issues.filter((issue) => issue.completedAt && issue.completedAt.getTime() >= weekStart);
    expect(thisWeek.length).toBeGreaterThanOrEqual(2);
  });

  it("gives some Done issues a past due date too", () => {
    const lateDone = plan.issues.filter((issue) => issue.status === "DONE" && issue.dueDate && issue.dueDate < plan.today);
    expect(lateDone.length).toBeGreaterThan(0);
  });

  it("creates the reserved issues as Todo in the current cycle with their acceptance criteria", () => {
    const reserved = [51, 52, 53].map((n) => byNumber.get(n)!);
    expect(reserved.map((issue) => issue.title)).toEqual([
      "Cycle burndown chart",
      "AI effort estimate",
      "Overdue and at-risk indicators",
    ]);
    for (const issue of reserved) {
      expect(issue).toMatchObject({ status: "TODO", cycle: 2, assignee: null, pullRequest: null });
      expect(issue.description).toContain("## Acceptance criteria");
    }
    const eng53 = byNumber.get(53)!.description!;
    expect(eng53).toContain('shows a red "Overdue" badge');
    expect(eng53).toContain('shows an amber "At risk" badge');
    expect(eng53).toContain("nothing new is stored in the database");
  });

  it("has a past, a current and an upcoming cycle that never overlap", () => {
    expect(plan.cycles.map((cycle) => cyclePhase(cycle, plan.today))).toEqual(["past", "current", "upcoming"]);
    for (const [index, cycle] of plan.cycles.entries()) {
      for (const other of plan.cycles.slice(index + 1)) expect(rangesOverlap(cycle, other)).toBe(false);
    }
  });

  it("puts everything in the past: creation, completion, activity, comments and PR links", () => {
    const stamps = [
      ...plan.issues.flatMap((issue) => [issue.createdAt, issue.updatedAt, issue.completedAt, issue.pullRequest?.createdAt]),
      ...plan.activities.map((activity) => activity.at),
      ...plan.comments.map((comment) => comment.at),
    ].filter((date): date is Date => date instanceof Date);
    for (const stamp of stamps) expect(stamp.getTime()).toBeLessThanOrEqual(now.getTime());
  });

  it("stamps completedAt on Done issues only", () => {
    for (const issue of plan.issues) expect(issue.completedAt !== null).toBe(issue.status === "DONE");
  });

  it("replays each issue's status history to its current status", () => {
    for (const issue of plan.issues) {
      const history = plan.activities.filter((a) => a.n === issue.n);
      expect(history[0]).toMatchObject({ type: "ISSUE_CREATED", actor: issue.creator });
      expect(history[0].at).toEqual(issue.createdAt);

      const initial = issue.status === "BACKLOG" ? "BACKLOG" : "TODO";
      let status: string = initial;
      for (const change of history.filter((a) => a.field === "status")) {
        expect(change.fromValue).toBe(status);
        status = change.toValue!;
      }
      expect(status).toBe(issue.status);

      const times = history.map((a) => a.at.getTime());
      expect(times).toEqual([...times].sort((a, b) => a - b));
    }
  });

  it("attributes pull request changes to GitHub, pointing at the link", () => {
    const viaGitHub = plan.activities.filter((a) => a.viaPullRequest);
    expect(viaGitHub.length).toBeGreaterThan(0);
    for (const activity of viaGitHub) {
      expect(activity.actor).toBeNull();
      expect(byNumber.get(activity.n)!.pullRequest).not.toBeNull();
    }
    expect(byNumber.get(6)!.pullRequest).toMatchObject({ number: 8, state: "MERGED" });
  });

  it("uses only known statuses, estimates, labels and members", () => {
    for (const issue of plan.issues) {
      expect(STATUS_ORDER).toContain(issue.status);
      if (issue.estimate !== null) expect(ESTIMATE_OPTIONS).toContain(issue.estimate);
      for (const label of issue.labels) expect(Object.keys(LABELS)).toContain(label);
      if (issue.assignee) expect(Object.keys(MEMBERS)).toContain(issue.assignee);
    }
  });

  it("orders each status column 0..n-1, most urgent first", () => {
    const rank = (priority: string) => (priority === "NO_PRIORITY" ? 99 : PRIORITY_ORDER.indexOf(priority as never));
    for (const status of STATUS_ORDER) {
      const column = plan.issues.filter((issue) => issue.status === status).sort((a, b) => a.sortOrder - b.sortOrder);
      expect(column.map((issue) => issue.sortOrder)).toEqual(column.map((_, index) => index));
      const ranks = column.map((issue) => rank(issue.priority));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });
});

it("moves due dates with the run date, so re-seeding keeps the board current", () => {
  const first = buildSeedPlan(new Date("2026-09-29T12:00:00Z"));
  const later = buildSeedPlan(new Date("2026-10-06T12:00:00Z"));
  const due = (plan: typeof first, n: number) => plan.issues.find((issue) => issue.n === n)!.dueDate;
  expect(due(first, 7)).toBe("2026-09-30");
  expect(due(later, 7)).toBe("2026-10-07");
});
