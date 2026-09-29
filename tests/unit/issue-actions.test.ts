import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const requireUser = vi.fn();
vi.mock("@/lib/auth", () => ({ requireUser }));

const service = {
  createIssue: vi.fn(),
  updateIssue: vi.fn(),
  deleteIssue: vi.fn(),
  searchIssues: vi.fn(),
  getIssueSummary: vi.fn(),
};
vi.mock("@/features/issues/service", () => service);

const { deleteIssueAction, getIssueSummaryAction, searchIssuesAction, updateIssueAction } = await import(
  "@/features/issues/actions"
);
const { IssueNotFoundError } = await import("@/features/issues/errors");

beforeEach(() => vi.clearAllMocks());

describe("deleteIssueAction", () => {
  it("is admin-only", async () => {
    requireUser.mockResolvedValue({ id: "u1", role: "MEMBER" });
    expect(await deleteIssueAction({ id: "i1" })).toEqual({ ok: false, error: "Only admins can delete issues." });
    expect(service.deleteIssue).not.toHaveBeenCalled();
  });

  it("deletes for admins", async () => {
    requireUser.mockResolvedValue({ id: "u1", role: "ADMIN" });
    expect(await deleteIssueAction({ id: "i1" })).toEqual({ ok: true, data: undefined });
    expect(service.deleteIssue).toHaveBeenCalledWith("i1");
  });
});

describe("updateIssueAction", () => {
  beforeEach(() => requireUser.mockResolvedValue({ id: "u1", role: "MEMBER" }));

  it("validates input before calling the service", async () => {
    const result = await updateIssueAction({ id: "i1", patch: { status: "SHIPPED" as never } });
    expect(result.ok).toBe(false);
    expect(service.updateIssue).not.toHaveBeenCalled();
  });

  it("passes the signed-in user as the actor", async () => {
    await updateIssueAction({ id: "i1", patch: { priority: "HIGH" } });
    expect(service.updateIssue).toHaveBeenCalledWith("u1", "i1", { priority: "HIGH" });
  });

  it("returns domain errors as user-facing messages", async () => {
    service.updateIssue.mockRejectedValue(new IssueNotFoundError());
    expect(await updateIssueAction({ id: "i1", patch: { title: "x" } })).toEqual({
      ok: false,
      error: "This issue no longer exists.",
    });
  });

  it("hides unexpected errors", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    service.updateIssue.mockRejectedValue(new Error("connection reset by peer"));
    const result = await updateIssueAction({ id: "i1", patch: { title: "x" } });
    expect(result).toEqual({ ok: false, error: "Something went wrong. Please try again." });
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("searchIssuesAction", () => {
  beforeEach(() => requireUser.mockResolvedValue({ id: "u1", role: "MEMBER" }));

  it("rejects a blank query before calling the service", async () => {
    const result = await searchIssuesAction({ q: "   " });
    expect(result.ok).toBe(false);
    expect(service.searchIssues).not.toHaveBeenCalled();
  });

  it("passes the trimmed query to the service", async () => {
    const rows = [{ id: "i1", identifier: "ENG-1", title: "x", status: "TODO" }];
    service.searchIssues.mockResolvedValue(rows);

    const result = await searchIssuesAction({ q: "  eng-1  " });

    expect(service.searchIssues).toHaveBeenCalledWith("eng-1");
    expect(result).toEqual({ ok: true, data: rows });
  });
});

describe("getIssueSummaryAction", () => {
  beforeEach(() => requireUser.mockResolvedValue({ id: "u1", role: "MEMBER" }));

  it("rejects a malformed identifier before calling the service", async () => {
    const result = await getIssueSummaryAction({ identifier: "not-an-identifier" });
    expect(result.ok).toBe(false);
    expect(service.getIssueSummary).not.toHaveBeenCalled();
  });

  it("passes a valid identifier to the service", async () => {
    service.getIssueSummary.mockResolvedValue({ id: "i1", status: "TODO", cycleId: null });

    const result = await getIssueSummaryAction({ identifier: "ENG-1" });

    expect(service.getIssueSummary).toHaveBeenCalledWith("ENG-1");
    expect(result).toEqual({ ok: true, data: { id: "i1", status: "TODO", cycleId: null } });
  });
});
