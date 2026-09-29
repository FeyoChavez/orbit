import { beforeEach, describe, expect, it, vi } from "vitest";

// The service is server-only and talks to Prisma; both are replaced with an in-memory fake
// whose `$transaction` runs the callback against a spy transaction client.
vi.mock("server-only", () => ({}));

const tx = {
  $queryRaw: vi.fn(),
  team: { update: vi.fn() },
  issue: { findUnique: vi.fn(), update: vi.fn(), create: vi.fn(), aggregate: vi.fn() },
  user: { findUnique: vi.fn() },
  cycle: { findFirst: vi.fn() },
  label: { findMany: vi.fn() },
  activity: { create: vi.fn(), createMany: vi.fn() },
};
const db = {
  $transaction: vi.fn((run: (client: typeof tx) => unknown) => run(tx)),
  issue: { findUnique: vi.fn(), deleteMany: vi.fn() },
  comment: { create: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db }));

const { applyIssuePatch, createIssue, updateIssue, deleteIssue } = await import("@/features/issues/service");
const { addComment } = await import("@/features/comments/service");
const { InvalidReferenceError, IssueNotFoundError } = await import("@/features/issues/errors");
const { createIssueSchema } = await import("@/features/issues/schemas");

const existing = {
  teamId: "team_eng",
  identifier: "ENG-7",
  title: "Fix login redirect",
  description: null,
  status: "TODO",
  priority: "MEDIUM",
  estimate: 3,
  dueDate: null,
  completedAt: null,
  assignee: null,
  cycle: null,
  labels: [{ label: { id: "l1", name: "Bug" } }],
};

beforeEach(() => {
  vi.clearAllMocks();
  tx.issue.findUnique.mockResolvedValue(existing);
});

describe("createIssue", () => {
  beforeEach(() => {
    tx.team.update.mockResolvedValue({ id: "team_eng", key: "ENG", issueCounter: 8 });
    tx.issue.aggregate.mockResolvedValue({ _min: { sortOrder: 5 } });
    tx.issue.create.mockResolvedValue({ id: "i8", identifier: "ENG-8" });
  });

  it("allocates the identifier from the counter inside the transaction and logs the creation", async () => {
    const result = await createIssue("u1", createIssueSchema.parse({ title: "New thing" }));

    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(tx.team.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { key: "ENG" }, data: { issueCounter: { increment: 1 } } }),
    );
    expect(tx.issue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          teamId: "team_eng",
          number: 8,
          identifier: "ENG-8",
          creatorId: "u1",
          sortOrder: 4, // above the current top of the column
          completedAt: null,
        }),
      }),
    );
    expect(tx.activity.create).toHaveBeenCalledWith({
      data: { issueId: "i8", actorId: "u1", type: "ISSUE_CREATED" },
    });
    expect(result).toEqual({ id: "i8", identifier: "ENG-8" });
  });

  it("stamps completedAt when created directly as Done", async () => {
    await createIssue("u1", createIssueSchema.parse({ title: "Already shipped", status: "DONE" }));
    expect(tx.issue.create.mock.calls[0][0].data.completedAt).toBeInstanceOf(Date);
  });

  it("rejects a label that does not belong to the team", async () => {
    tx.label.findMany.mockResolvedValue([]);
    await expect(
      createIssue("u1", createIssueSchema.parse({ title: "t", labelIds: ["ghost"] })),
    ).rejects.toBeInstanceOf(InvalidReferenceError);
    expect(tx.issue.create).not.toHaveBeenCalled();
  });
});

describe("updateIssue", () => {
  it("locks the row, applies the status transition and logs through the same transaction", async () => {
    const result = await updateIssue("u1", "i7", { status: "DONE" });

    expect(tx.$queryRaw).toHaveBeenCalledOnce();
    expect(tx.$queryRaw.mock.calls[0][0].join("?")).toMatch(/FOR UPDATE/);
    const { data } = tx.issue.update.mock.calls[0][0];
    expect(data.status).toBe("DONE");
    expect(data.completedAt).toBeInstanceOf(Date);
    expect(tx.activity.createMany).toHaveBeenCalledWith({
      data: [{ issueId: "i7", actorId: "u1", type: "FIELD_CHANGED", field: "status", fromValue: "TODO", toValue: "DONE" }],
    });
    expect(result).toEqual({ identifier: "ENG-7", changed: true });
  });

  it("clears completedAt when an issue leaves Done", async () => {
    tx.issue.findUnique.mockResolvedValue({ ...existing, status: "DONE", completedAt: new Date("2026-09-01") });
    await updateIssue("u1", "i7", { status: "IN_PROGRESS" });
    expect(tx.issue.update.mock.calls[0][0].data).toMatchObject({ status: "IN_PROGRESS", completedAt: null });
  });

  it("writes nothing when the patch changes nothing", async () => {
    tx.label.findMany.mockResolvedValue([{ id: "l1", name: "Bug" }]);
    const result = await updateIssue("u1", "i7", { title: "Fix login redirect", priority: "MEDIUM", labelIds: ["l1"] });
    expect(tx.issue.update).not.toHaveBeenCalled();
    expect(tx.activity.createMany).not.toHaveBeenCalled();
    expect(result.changed).toBe(false);
  });

  it("persists a reorder alone in one row update, with no activity logged (FR-07, ADR-7)", async () => {
    const result = await updateIssue("u1", "i7", { sortOrder: 2.5 });

    expect(tx.issue.update).toHaveBeenCalledOnce();
    expect(tx.issue.update).toHaveBeenCalledWith({ where: { id: "i7" }, data: { sortOrder: 2.5 } });
    expect(tx.activity.createMany).not.toHaveBeenCalled();
    expect(result.changed).toBe(true);
  });

  it("combines a reorder with a status change in the same row update", async () => {
    await updateIssue("u1", "i7", { sortOrder: -1, status: "DONE" });

    const { data } = tx.issue.update.mock.calls[0][0];
    expect(data.sortOrder).toBe(-1);
    expect(data.status).toBe("DONE");
    expect(data.completedAt).toBeInstanceOf(Date);
    expect(tx.activity.createMany).toHaveBeenCalledWith({
      data: [{ issueId: "i7", actorId: "u1", type: "FIELD_CHANGED", field: "status", fromValue: "TODO", toValue: "DONE" }],
    });
  });

  it("replaces labels and records their names", async () => {
    tx.label.findMany.mockResolvedValue([{ id: "l2", name: "Frontend" }]);
    await updateIssue("u1", "i7", { labelIds: ["l2"] });

    expect(tx.issue.update.mock.calls[0][0].data.labels).toEqual({ deleteMany: {}, create: [{ labelId: "l2" }] });
    expect(tx.activity.createMany.mock.calls[0][0].data[0]).toMatchObject({
      field: "labels",
      fromValue: '["Bug"]',
      toValue: '["Frontend"]',
    });
  });

  it("snapshots the assignee name and stores the id", async () => {
    tx.user.findUnique.mockResolvedValue({ id: "u2", name: "Ada Lovelace", image: null, githubLogin: "ada" });
    await updateIssue("u1", "i7", { assigneeId: "u2" });

    expect(tx.issue.update.mock.calls[0][0].data).toEqual({ assigneeId: "u2" });
    expect(tx.activity.createMany.mock.calls[0][0].data[0]).toMatchObject({
      field: "assignee",
      fromValue: null,
      toValue: "Ada Lovelace",
    });
  });

  it("rejects an assignee that does not exist", async () => {
    tx.user.findUnique.mockResolvedValue(null);
    await expect(updateIssue("u1", "i7", { assigneeId: "ghost" })).rejects.toBeInstanceOf(InvalidReferenceError);
    expect(tx.issue.update).not.toHaveBeenCalled();
  });

  it("reports a missing issue", async () => {
    tx.issue.findUnique.mockResolvedValue(null);
    await expect(updateIssue("u1", "nope", { title: "x" })).rejects.toBeInstanceOf(IssueNotFoundError);
  });
});

describe("applyIssuePatch", () => {
  it("runs in the caller's transaction and tags GitHub changes with their pull request", async () => {
    await applyIssuePatch(tx as never, null, "i7", { status: "IN_REVIEW" }, { pullRequestId: "pr1" });

    expect(db.$transaction).not.toHaveBeenCalled();
    expect(tx.$queryRaw.mock.calls[0][0].join("?")).toMatch(/FOR UPDATE/);
    expect(tx.activity.createMany).toHaveBeenCalledWith({
      data: [
        {
          issueId: "i7",
          actorId: null,
          type: "FIELD_CHANGED",
          field: "status",
          fromValue: "TODO",
          toValue: "IN_REVIEW",
          pullRequestId: "pr1",
        },
      ],
    });
  });
});

describe("deleteIssue", () => {
  it("reports a missing issue", async () => {
    db.issue.deleteMany.mockResolvedValue({ count: 0 });
    await expect(deleteIssue("nope")).rejects.toBeInstanceOf(IssueNotFoundError);
  });
});

describe("addComment", () => {
  it("refuses to comment on an issue that does not exist", async () => {
    db.issue.findUnique.mockResolvedValue(null);
    await expect(addComment("u1", "nope", "hi")).rejects.toBeInstanceOf(IssueNotFoundError);
    expect(db.comment.create).not.toHaveBeenCalled();
  });

  it("stores the comment with its author", async () => {
    db.issue.findUnique.mockResolvedValue({ id: "i7" });
    db.comment.create.mockResolvedValue({ id: "c1" });
    await addComment("u1", "i7", "Looks good");
    expect(db.comment.create).toHaveBeenCalledWith({
      data: { issueId: "i7", authorId: "u1", body: "Looks good" },
      select: { id: true },
    });
  });
});
