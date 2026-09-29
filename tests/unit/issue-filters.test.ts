import { describe, expect, it } from "vitest";

import { buildIssuesQuery, EMPTY_FILTERS, hasActiveFilters, parseIssueFilters } from "@/features/issues/filters";

describe("parseIssueFilters", () => {
  it("parses comma-separated lists into enum values", () => {
    expect(
      parseIssueFilters({
        status: "todo,in_progress",
        priority: "URGENT,high",
        assignee: "FeyoChavez,none",
        label: "Bug,Frontend",
        q: "  login  ",
      }),
    ).toEqual({
      status: ["TODO", "IN_PROGRESS"],
      priority: ["URGENT", "HIGH"],
      assignee: ["feyochavez", "none"],
      label: ["Bug", "Frontend"],
      q: "login",
    });
  });

  it("drops unknown values and duplicates instead of failing", () => {
    expect(parseIssueFilters({ status: "todo,nope,todo,toString", priority: "whenever" })).toMatchObject({
      status: ["TODO"],
      priority: [],
    });
  });

  it("accepts repeated params", () => {
    expect(parseIssueFilters({ label: ["Bug", "Docs"] }).label).toEqual(["Bug", "Docs"]);
  });

  it("returns empty filters for an empty URL", () => {
    expect(parseIssueFilters({})).toEqual(EMPTY_FILTERS);
  });
});

describe("buildIssuesQuery", () => {
  it("round-trips through parseIssueFilters", () => {
    const filters = {
      status: ["TODO" as const, "IN_REVIEW" as const],
      priority: ["LOW" as const],
      assignee: ["feyochavez"],
      label: ["Needs design"],
      q: "cmd k",
    };
    const query = buildIssuesQuery(filters);
    expect(query).toBe("?status=todo,in_review&priority=low&assignee=feyochavez&label=Needs%20design&q=cmd%20k");

    const params = Object.fromEntries(new URLSearchParams(query));
    expect(parseIssueFilters(params)).toEqual(filters);
  });

  it("keeps unrelated params such as the open issue", () => {
    expect(buildIssuesQuery({ ...EMPTY_FILTERS, status: ["DONE"] }, { issue: "ENG-4", status: "todo" })).toBe(
      "?issue=ENG-4&status=done",
    );
  });

  it("returns an empty string when there is nothing to encode", () => {
    expect(buildIssuesQuery(EMPTY_FILTERS)).toBe("");
  });
});

describe("hasActiveFilters", () => {
  it("is false only for empty filters", () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, q: "x" })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, label: ["Bug"] })).toBe(true);
  });
});
