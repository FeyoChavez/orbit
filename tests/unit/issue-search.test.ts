import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = { issue: { findMany: vi.fn(), findUnique: vi.fn() } };
vi.mock("@/lib/db", () => ({ db }));

const { getIssueSummary, searchIssues } = await import("@/features/issues/service");

describe("searchIssues", () => {
  it("matches by title or identifier, scoped to the team, most recent first, capped at 8", async () => {
    const rows = [{ id: "i1", identifier: "ENG-9", title: "Fix login redirect", status: "TODO" }];
    db.issue.findMany.mockResolvedValue(rows);

    const result = await searchIssues("login");

    expect(db.issue.findMany).toHaveBeenCalledWith({
      where: {
        team: { key: "ENG" },
        OR: [
          { title: { contains: "login", mode: "insensitive" } },
          { identifier: { contains: "login", mode: "insensitive" } },
        ],
      },
      select: { id: true, identifier: true, title: true, status: true },
      orderBy: { number: "desc" },
      take: 8,
    });
    expect(result).toEqual(rows);
  });
});

describe("getIssueSummary", () => {
  it("looks up by exact identifier, not a substring match", async () => {
    db.issue.findUnique.mockResolvedValue({ id: "i1", status: "IN_PROGRESS", cycleId: "c1" });

    const result = await getIssueSummary("ENG-1");

    expect(db.issue.findUnique).toHaveBeenCalledWith({
      where: { identifier: "ENG-1" },
      select: { id: true, status: true, cycleId: true },
    });
    expect(result).toEqual({ id: "i1", status: "IN_PROGRESS", cycleId: "c1" });
  });

  it("returns null for an identifier that does not exist", async () => {
    db.issue.findUnique.mockResolvedValue(null);
    expect(await getIssueSummary("ENG-999")).toBeNull();
  });
});
