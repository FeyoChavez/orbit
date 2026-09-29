import { describe, expect, it } from "vitest";

import { decodeLabelNames, diffIssue, type IssueSnapshot } from "@/features/issues/domain";

const base: IssueSnapshot = {
  title: "Fix login redirect",
  description: "Steps to reproduce",
  status: "TODO",
  priority: "MEDIUM",
  estimate: 3,
  dueDate: "2026-10-01",
  assignee: { id: "u1", name: "Ada" },
  cycle: { id: "c1", name: "Cycle 1" },
  labels: [
    { id: "l1", name: "Bug" },
    { id: "l2", name: "Frontend" },
  ],
};

describe("diffIssue", () => {
  it("returns nothing when nothing changed", () => {
    expect(diffIssue(base, { ...base, labels: [...base.labels].reverse() })).toEqual([]);
  });

  it("records old and new values for scalar fields", () => {
    const changes = diffIssue(base, {
      ...base,
      title: "Fix the login redirect",
      status: "IN_PROGRESS",
      priority: "URGENT",
      estimate: null,
      dueDate: "2026-10-03",
    });
    expect(changes).toEqual([
      { field: "title", fromValue: "Fix login redirect", toValue: "Fix the login redirect" },
      { field: "status", fromValue: "TODO", toValue: "IN_PROGRESS" },
      { field: "priority", fromValue: "MEDIUM", toValue: "URGENT" },
      { field: "estimate", fromValue: "3", toValue: null },
      { field: "dueDate", fromValue: "2026-10-01", toValue: "2026-10-03" },
    ]);
  });

  it("snapshots names for assignee and cycle, compared by id", () => {
    expect(diffIssue(base, { ...base, assignee: null, cycle: { id: "c2", name: "Cycle 2" } })).toEqual([
      { field: "assignee", fromValue: "Ada", toValue: null },
      { field: "cycle", fromValue: "Cycle 1", toValue: "Cycle 2" },
    ]);
    // Same id, different display name: not a change.
    expect(diffIssue(base, { ...base, assignee: { id: "u1", name: "Ada L." } })).toEqual([]);
  });

  it("logs description edits without storing the text", () => {
    expect(diffIssue(base, { ...base, description: "New text" })).toEqual([
      { field: "description", fromValue: null, toValue: null },
    ]);
    expect(diffIssue({ ...base, description: null }, { ...base, description: "" })).toEqual([]);
  });

  it("stores label sets as sorted JSON name lists", () => {
    const [change] = diffIssue(base, { ...base, labels: [{ id: "l3", name: "Backend, API" }] });
    expect(change.field).toBe("labels");
    expect(decodeLabelNames(change.fromValue)).toEqual(["Bug", "Frontend"]);
    expect(decodeLabelNames(change.toValue)).toEqual(["Backend, API"]);
  });
});

describe("decodeLabelNames", () => {
  it("tolerates empty or malformed values", () => {
    expect(decodeLabelNames(null)).toEqual([]);
    expect(decodeLabelNames("not json")).toEqual([]);
    expect(decodeLabelNames('{"a":1}')).toEqual([]);
  });
});
