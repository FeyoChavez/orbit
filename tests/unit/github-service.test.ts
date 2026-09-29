import { beforeEach, describe, expect, it, vi } from "vitest";

import { pullRequestEventSchema, type PullRequestEvent } from "@/features/github/schemas";

// The service is server-only and talks to Prisma; both are replaced with an in-memory fake
// whose `$transaction` runs the callback against a spy transaction client.
vi.mock("server-only", () => ({}));

const deliveries = new Set<string>();
const tx = {
  // INSERT … ON CONFLICT DO NOTHING: 1 row the first time a delivery id is seen, 0 after.
  $executeRaw: vi.fn((_strings: TemplateStringsArray, deliveryId: string) => {
    if (deliveries.has(deliveryId)) return Promise.resolve(0);
    deliveries.add(deliveryId);
    return Promise.resolve(1);
  }),
  $queryRaw: vi.fn(),
  pullRequestLink: { updateMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
  activity: { create: vi.fn() },
};
const db = { $transaction: vi.fn((run: (client: typeof tx) => unknown) => run(tx)) };
vi.mock("@/lib/db", () => ({ db }));

const applyIssuePatch = vi.fn();
vi.mock("@/features/issues/service", () => ({ applyIssuePatch }));

const { processPullRequestEvent } = await import("@/features/github/service");

function event(action: string, pr: Record<string, unknown> = {}): PullRequestEvent {
  return pullRequestEventSchema.parse({
    action,
    pull_request: {
      number: 12,
      title: "ENG-7: Fix login redirect",
      body: "Closes ENG-7\n\nAlso touches ENG-99.",
      html_url: "https://github.com/acme/orbit/pull/12",
      draft: false,
      merged: false,
      head: { ref: "eng-7-fix-login-redirect" },
      ...pr,
    },
    repository: { full_name: "acme/orbit" },
  });
}

const eng7 = { id: "i7", identifier: "ENG-7", status: "IN_PROGRESS" };

beforeEach(() => {
  vi.clearAllMocks();
  deliveries.clear();
  tx.$queryRaw.mockResolvedValue([eng7]);
  tx.pullRequestLink.findUnique.mockResolvedValue(null);
  tx.pullRequestLink.create.mockResolvedValue({ id: "pr1" });
  applyIssuePatch.mockResolvedValue({ identifier: "ENG-7", changed: true });
});

describe("processPullRequestEvent — idempotency", () => {
  it("records the delivery id in the same transaction as the changes", async () => {
    await processPullRequestEvent("d-1", event("opened"));

    expect(db.$transaction).toHaveBeenCalledOnce();
    const [strings, deliveryId] = tx.$executeRaw.mock.calls[0];
    expect(strings.join("?")).toMatch(/INSERT INTO webhook_deliveries [\s\S]* ON CONFLICT \(delivery_id\) DO NOTHING/);
    expect(deliveryId).toBe("d-1");
  });

  it("treats a repeated delivery as a no-op", async () => {
    await processPullRequestEvent("d-1", event("opened"));
    vi.clearAllMocks();

    const outcome = await processPullRequestEvent("d-1", event("opened"));

    expect(outcome).toEqual({ result: "duplicate" });
    expect(tx.pullRequestLink.updateMany).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.pullRequestLink.create).not.toHaveBeenCalled();
    expect(tx.activity.create).not.toHaveBeenCalled();
    expect(applyIssuePatch).not.toHaveBeenCalled();
  });

  it("processes a different delivery of the same PR", async () => {
    await processPullRequestEvent("d-1", event("opened"));
    const outcome = await processPullRequestEvent("d-2", event("reopened"));
    expect(outcome.result).toBe("processed");
  });

  it("lets a failure propagate so the whole transaction, delivery record included, rolls back", async () => {
    applyIssuePatch.mockRejectedValue(new Error("db down"));
    await expect(processPullRequestEvent("d-1", event("opened"))).rejects.toThrow("db down");
  });

  it("ignores actions FR-15 doesn't handle without opening a transaction", async () => {
    const outcome = await processPullRequestEvent("d-1", event("synchronize"));
    expect(outcome).toEqual({ result: "ignored", reason: 'action "synchronize"' });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("processPullRequestEvent — opened", () => {
  it("locks the referenced issues in id order", async () => {
    await processPullRequestEvent("d-1", event("opened"));
    const [strings, identifiers] = tx.$queryRaw.mock.calls[0];
    expect(strings.join("?")).toMatch(/WHERE identifier = ANY\(\?::text\[\]\)\s+ORDER BY id\s+FOR UPDATE/);
    expect(identifiers).toEqual(["ENG-7", "ENG-99"]);
  });

  it("locks issues before touching link rows, the same order an issue delete uses", async () => {
    await processPullRequestEvent("d-1", event("opened"));
    const lockedAt = tx.$queryRaw.mock.invocationCallOrder[0];
    const linksAt = tx.pullRequestLink.updateMany.mock.invocationCallOrder[0];
    expect(lockedAt).toBeLessThan(linksAt);
  });

  it("links the PR, logs it as GitHub and moves the issue to In Review", async () => {
    const outcome = await processPullRequestEvent("d-1", event("opened"));

    expect(tx.pullRequestLink.create).toHaveBeenCalledWith({
      data: { issueId: "i7", repo: "acme/orbit", number: 12, url: "https://github.com/acme/orbit/pull/12", state: "OPEN" },
      select: { id: true },
    });
    expect(tx.activity.create).toHaveBeenCalledWith({
      data: { issueId: "i7", actorId: null, type: "PR_LINKED", toValue: "acme/orbit#12", pullRequestId: "pr1" },
    });
    expect(applyIssuePatch).toHaveBeenCalledWith(tx, null, "i7", { status: "IN_REVIEW" }, { pullRequestId: "pr1" });
    expect(outcome).toEqual({
      result: "processed",
      state: "OPEN",
      issues: [{ identifier: "ENG-7", linked: true, status: { from: "IN_PROGRESS", to: "IN_REVIEW" } }],
      unknown: ["ENG-99"],
    });
  });

  it("keeps existing links in sync with the PR state", async () => {
    await processPullRequestEvent("d-1", event("reopened"));
    expect(tx.pullRequestLink.updateMany).toHaveBeenCalledWith({
      where: { repo: "acme/orbit", number: 12, state: { not: "OPEN" } },
      data: { state: "OPEN", url: "https://github.com/acme/orbit/pull/12" },
    });
  });

  it("doesn't link twice or log a second PR_LINKED entry", async () => {
    tx.pullRequestLink.findUnique.mockResolvedValue({ id: "pr1" });
    const outcome = await processPullRequestEvent("d-1", event("ready_for_review"));

    expect(tx.pullRequestLink.create).not.toHaveBeenCalled();
    expect(tx.activity.create).not.toHaveBeenCalled();
    expect(applyIssuePatch).toHaveBeenCalledWith(tx, null, "i7", { status: "IN_REVIEW" }, { pullRequestId: "pr1" });
    expect(outcome).toMatchObject({ issues: [{ identifier: "ENG-7", linked: false }] });
  });

  it("links a draft without moving the issue", async () => {
    await processPullRequestEvent("d-1", event("opened", { draft: true }));
    expect(tx.pullRequestLink.create).toHaveBeenCalledOnce();
    expect(applyIssuePatch).not.toHaveBeenCalled();
  });

  it("doesn't move a Done issue back to In Review", async () => {
    tx.$queryRaw.mockResolvedValue([{ ...eng7, status: "DONE" }]);
    const outcome = await processPullRequestEvent("d-1", event("reopened"));
    expect(applyIssuePatch).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({ issues: [{ identifier: "ENG-7", linked: true, status: null }] });
  });

  it("skips the lock query when the PR references nothing", async () => {
    const outcome = await processPullRequestEvent(
      "d-1",
      event("opened", { title: "Bump deps", body: null, head: { ref: "renovate/deps" } }),
    );
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(outcome).toEqual({ result: "processed", state: "OPEN", issues: [], unknown: [] });
  });
});

describe("processPullRequestEvent — closed", () => {
  it("moves issues with a closing keyword to Done when merged", async () => {
    tx.pullRequestLink.findUnique.mockResolvedValue({ id: "pr1" });
    tx.$queryRaw.mockResolvedValue([{ ...eng7, status: "IN_REVIEW" }]);

    const outcome = await processPullRequestEvent("d-1", event("closed", { merged: true }));

    expect(tx.$queryRaw.mock.calls[0][1]).toEqual(["ENG-7"]); // ENG-99 is only mentioned, not closed
    expect(tx.pullRequestLink.updateMany.mock.calls[0][0].data.state).toBe("MERGED");
    expect(applyIssuePatch).toHaveBeenCalledWith(tx, null, "i7", { status: "DONE" }, { pullRequestId: "pr1" });
    expect(outcome).toMatchObject({ state: "MERGED", issues: [{ status: { from: "IN_REVIEW", to: "DONE" } }] });
  });

  it("links a merged PR the webhook never saw open", async () => {
    await processPullRequestEvent("d-1", event("closed", { merged: true }));
    expect(tx.pullRequestLink.create.mock.calls[0][0].data.state).toBe("MERGED");
    expect(tx.activity.create).toHaveBeenCalledOnce();
  });

  it("only updates link state when merged without a closing keyword", async () => {
    const outcome = await processPullRequestEvent("d-1", event("closed", { merged: true, body: "Part of ENG-7" }));
    expect(tx.pullRequestLink.updateMany).toHaveBeenCalledOnce();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(applyIssuePatch).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({ state: "MERGED", issues: [] });
  });

  it("marks links closed and leaves issues alone when closed unmerged", async () => {
    const outcome = await processPullRequestEvent("d-1", event("closed", { merged: false }));
    expect(tx.pullRequestLink.updateMany.mock.calls[0][0].data.state).toBe("CLOSED");
    expect(applyIssuePatch).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({ state: "CLOSED", issues: [] });
  });
});
