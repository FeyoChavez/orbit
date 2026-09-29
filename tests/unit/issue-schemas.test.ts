import { describe, expect, it } from "vitest";

import { addCommentSchema } from "@/features/comments/schemas";
import { createIssueSchema, getIssueSummarySchema, searchIssuesSchema, updateIssueSchema } from "@/features/issues/schemas";

describe("createIssueSchema", () => {
  it("fills defaults for a title-only issue", () => {
    expect(createIssueSchema.parse({ title: "  Ship it  " })).toEqual({
      title: "Ship it",
      description: null,
      status: "BACKLOG",
      priority: "NO_PRIORITY",
      assigneeId: null,
      labelIds: [],
      estimate: null,
      cycleId: null,
      dueDate: null,
    });
  });

  it("requires a non-blank title under 255 characters", () => {
    expect(createIssueSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(createIssueSchema.safeParse({ title: "x".repeat(256) }).success).toBe(false);
  });

  it("stores blank descriptions as null", () => {
    expect(createIssueSchema.parse({ title: "t", description: "  \n " }).description).toBeNull();
  });

  it("rejects unknown enum values and non-integer estimates", () => {
    expect(createIssueSchema.safeParse({ title: "t", status: "DOING" }).success).toBe(false);
    expect(createIssueSchema.safeParse({ title: "t", priority: "CRITICAL" }).success).toBe(false);
    expect(createIssueSchema.safeParse({ title: "t", estimate: 2.5 }).success).toBe(false);
    expect(createIssueSchema.safeParse({ title: "t", estimate: -1 }).success).toBe(false);
  });

  it("accepts real calendar dates only", () => {
    expect(createIssueSchema.parse({ title: "t", dueDate: "2028-02-29" }).dueDate).toBe("2028-02-29");
    expect(createIssueSchema.safeParse({ title: "t", dueDate: "2026-02-31" }).success).toBe(false);
    expect(createIssueSchema.safeParse({ title: "t", dueDate: "2026-02-29" }).success).toBe(false);
    expect(createIssueSchema.safeParse({ title: "t", dueDate: "2026-13-01" }).success).toBe(false);
    expect(createIssueSchema.safeParse({ title: "t", dueDate: "10/01/2026" }).success).toBe(false);
  });
});

describe("updateIssueSchema", () => {
  it("accepts a partial patch and allows clearing nullable fields", () => {
    expect(updateIssueSchema.parse({ id: "i1", patch: { assigneeId: null, dueDate: null } })).toEqual({
      id: "i1",
      patch: { assigneeId: null, dueDate: null },
    });
  });

  it("rejects empty patches and unknown fields", () => {
    expect(updateIssueSchema.safeParse({ id: "i1", patch: {} }).success).toBe(false);
    expect(updateIssueSchema.safeParse({ id: "i1", patch: { completedAt: "2026-01-01" } }).success).toBe(false);
    expect(updateIssueSchema.safeParse({ id: "i1", patch: { identifier: "ENG-9" } }).success).toBe(false);
  });

  it("does not allow blanking the title", () => {
    expect(updateIssueSchema.safeParse({ id: "i1", patch: { title: " " } }).success).toBe(false);
  });

  it("accepts a sortOrder patch, including negative and fractional values", () => {
    expect(updateIssueSchema.parse({ id: "i1", patch: { sortOrder: -0.5 } }).patch).toEqual({ sortOrder: -0.5 });
  });

  it("rejects a non-finite sortOrder", () => {
    expect(updateIssueSchema.safeParse({ id: "i1", patch: { sortOrder: Infinity } }).success).toBe(false);
    expect(updateIssueSchema.safeParse({ id: "i1", patch: { sortOrder: NaN } }).success).toBe(false);
  });
});

describe("searchIssuesSchema", () => {
  it("trims and requires a non-blank query", () => {
    expect(searchIssuesSchema.parse({ q: "  eng-1  " }).q).toBe("eng-1");
    expect(searchIssuesSchema.safeParse({ q: "   " }).success).toBe(false);
    expect(searchIssuesSchema.safeParse({ q: "x".repeat(201) }).success).toBe(false);
  });
});

describe("getIssueSummarySchema", () => {
  it("accepts a well-formed identifier", () => {
    expect(getIssueSummarySchema.parse({ identifier: "ENG-1" }).identifier).toBe("ENG-1");
  });

  it("rejects anything that is not an identifier, including a substring of one", () => {
    expect(getIssueSummarySchema.safeParse({ identifier: "eng-1" }).success).toBe(false);
    expect(getIssueSummarySchema.safeParse({ identifier: "ENG-" }).success).toBe(false);
    expect(getIssueSummarySchema.safeParse({ identifier: "1" }).success).toBe(false);
    expect(getIssueSummarySchema.safeParse({ identifier: "" }).success).toBe(false);
  });
});

describe("addCommentSchema", () => {
  it("trims and requires a body", () => {
    expect(addCommentSchema.parse({ issueId: "i1", body: "  hi " }).body).toBe("hi");
    expect(addCommentSchema.safeParse({ issueId: "i1", body: "   " }).success).toBe(false);
    expect(addCommentSchema.safeParse({ issueId: "i1", body: "x".repeat(10_001) }).success).toBe(false);
  });
});
