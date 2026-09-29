import { beforeEach, describe, expect, it, vi } from "vitest";

// The service is server-only and talks to Prisma; both are replaced with an in-memory fake
// whose `$transaction` runs the callback against a spy transaction client.
vi.mock("server-only", () => ({}));

const tx = {
  $queryRaw: vi.fn(),
  cycle: { findFirst: vi.fn(), aggregate: vi.fn(), create: vi.fn() },
};
const db = {
  $transaction: vi.fn((run: (client: typeof tx) => unknown) => run(tx)),
  cycle: { findMany: vi.fn(), findFirst: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db }));

const listIssuesInCycle = vi.fn();
vi.mock("@/features/issues/service", () => ({ listIssuesInCycle }));

const { createCycle, getCycle, listCycles } = await import("@/features/cycles/service");
const { CycleOverlapError } = await import("@/features/cycles/errors");

const input = { name: "Cycle 4", startsAt: "2026-09-28", endsAt: "2026-10-11" };

beforeEach(() => {
  vi.clearAllMocks();
  tx.$queryRaw.mockResolvedValue([{ id: "team_eng" }]);
  tx.cycle.findFirst.mockResolvedValue(null);
  tx.cycle.aggregate.mockResolvedValue({ _max: { number: 3 } });
  tx.cycle.create.mockResolvedValue({ id: "c4", number: 4, name: "Cycle 4" });
});

describe("createCycle", () => {
  it("locks the team row, then numbers the cycle after the highest existing one", async () => {
    const result = await createCycle(input);

    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(tx.$queryRaw.mock.calls[0][0].join("?")).toMatch(/FROM teams WHERE key = \? FOR UPDATE/);
    expect(tx.cycle.create).toHaveBeenCalledWith({
      data: {
        teamId: "team_eng",
        number: 4,
        name: "Cycle 4",
        startsAt: new Date("2026-09-28T00:00:00.000Z"),
        endsAt: new Date("2026-10-11T00:00:00.000Z"),
      },
      select: { id: true, number: true, name: true },
    });
    expect(result).toEqual({ id: "c4", number: 4, name: "Cycle 4" });
  });

  it("numbers the first cycle 1", async () => {
    tx.cycle.aggregate.mockResolvedValue({ _max: { number: null } });
    await createCycle(input);
    expect(tx.cycle.create.mock.calls[0][0].data.number).toBe(1);
  });

  it("checks overlaps inclusively, inside the transaction", async () => {
    await createCycle(input);
    expect(tx.cycle.findFirst).toHaveBeenCalledWith({
      where: {
        teamId: "team_eng",
        startsAt: { lte: new Date("2026-10-11T00:00:00.000Z") },
        endsAt: { gte: new Date("2026-09-28T00:00:00.000Z") },
      },
      select: { name: true },
    });
  });

  it("rejects overlapping dates with a message naming the other cycle", async () => {
    tx.cycle.findFirst.mockResolvedValue({ name: "Cycle 3" });
    const error = await createCycle(input).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(CycleOverlapError);
    expect((error as Error).message).toContain("Cycle 3");
    expect(tx.cycle.create).not.toHaveBeenCalled();
  });
});

describe("listCycles", () => {
  it("returns calendar dates and progress for each cycle", async () => {
    db.cycle.findMany.mockResolvedValue([
      {
        id: "c3",
        number: 3,
        name: "Cycle 3",
        startsAt: new Date("2026-09-14T00:00:00Z"),
        endsAt: new Date("2026-09-27T00:00:00Z"),
        issues: [
          { status: "DONE", estimate: 3 },
          { status: "TODO", estimate: 5 },
        ],
      },
    ]);

    const [cycle] = await listCycles();

    expect(db.cycle.findMany.mock.calls[0][0]).toMatchObject({ where: { team: { key: "ENG" } } });
    expect(cycle).toMatchObject({ id: "c3", startsAt: "2026-09-14", endsAt: "2026-09-27" });
    expect(cycle.progress).toMatchObject({ scope: 8, completed: 3, percent: 37 });
    expect(cycle).not.toHaveProperty("issues");
  });
});

describe("getCycle", () => {
  it("returns null for a cycle that doesn't exist, without loading issues", async () => {
    db.cycle.findFirst.mockResolvedValue(null);
    expect(await getCycle("nope")).toBeNull();
    expect(listIssuesInCycle).not.toHaveBeenCalled();
  });

  it("includes the cycle's issues and derives progress from them", async () => {
    db.cycle.findFirst.mockResolvedValue({
      id: "c3",
      number: 3,
      name: "Cycle 3",
      startsAt: new Date("2026-09-14T00:00:00Z"),
      endsAt: new Date("2026-09-27T00:00:00Z"),
    });
    const issues = [{ id: "i1", status: "DONE", estimate: 2 }];
    listIssuesInCycle.mockResolvedValue(issues);

    const cycle = await getCycle("c3");

    expect(listIssuesInCycle).toHaveBeenCalledWith("c3");
    expect(cycle?.issues).toBe(issues);
    expect(cycle?.progress).toMatchObject({ scope: 2, completed: 2, percent: 100 });
  });
});
