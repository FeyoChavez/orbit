import { describe, expect, it, vi } from "vitest";

import { allocateIssueIdentifier, formatIdentifier, type TeamCounterClient } from "@/features/issues/domain";

describe("formatIdentifier", () => {
  it("joins the team key and number", () => {
    expect(formatIdentifier("ENG", 1)).toBe("ENG-1");
    expect(formatIdentifier("ENG", 1042)).toBe("ENG-1042");
  });

  it("rejects numbers that are not positive integers", () => {
    expect(() => formatIdentifier("ENG", 0)).toThrow();
    expect(() => formatIdentifier("ENG", -3)).toThrow();
    expect(() => formatIdentifier("ENG", 1.5)).toThrow();
  });
});

/** In-memory team row that behaves like Postgres' atomic `issue_counter = issue_counter + 1`. */
function fakeTransaction(start = 0) {
  let counter = start;
  const update = vi.fn(async (args: Parameters<TeamCounterClient["team"]["update"]>[0]) => {
    // Yield first so concurrent callers interleave like real transactions would.
    await Promise.resolve();
    counter += args.data.issueCounter.increment;
    return { id: "team_eng", key: args.where.key, issueCounter: counter };
  });
  return { tx: { team: { update } } satisfies TeamCounterClient, update };
}

describe("allocateIssueIdentifier", () => {
  it("increments the team counter atomically instead of reading MAX() + 1", async () => {
    const { tx, update } = fakeTransaction(41);

    const result = await allocateIssueIdentifier(tx, "ENG");

    expect(update).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith({
      where: { key: "ENG" },
      data: { issueCounter: { increment: 1 } },
      select: { id: true, key: true, issueCounter: true },
    });
    expect(result).toEqual({ teamId: "team_eng", number: 42, identifier: "ENG-42" });
  });

  it("defaults to the ENG team", async () => {
    const { tx, update } = fakeTransaction();
    await allocateIssueIdentifier(tx);
    expect(update.mock.calls[0][0].where).toEqual({ key: "ENG" });
  });

  it("uses the counter value returned by the update for both number and identifier", async () => {
    const { tx } = fakeTransaction(6);
    const { number, identifier } = await allocateIssueIdentifier(tx);
    expect(number).toBe(7);
    expect(identifier).toBe(`ENG-${number}`);
  });

  it("never hands out the same identifier to concurrent callers", async () => {
    const { tx } = fakeTransaction();

    const results = await Promise.all(Array.from({ length: 50 }, () => allocateIssueIdentifier(tx)));

    const identifiers = results.map((result) => result.identifier);
    expect(new Set(identifiers).size).toBe(50);
    expect(results.map((result) => result.number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 50 }, (_, index) => index + 1),
    );
  });

  it("propagates a missing team instead of inventing an identifier", async () => {
    const tx: TeamCounterClient = {
      team: { update: vi.fn().mockRejectedValue(new Error("Record to update not found")) },
    };
    await expect(allocateIssueIdentifier(tx)).rejects.toThrow("not found");
  });
});
