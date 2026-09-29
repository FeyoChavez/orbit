import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));

const requireUser = vi.fn();
vi.mock("@/lib/auth", () => ({ requireUser }));

const service = { createCycle: vi.fn() };
vi.mock("@/features/cycles/service", () => service);

const { createCycleAction } = await import("@/features/cycles/actions");
const { CycleOverlapError } = await import("@/features/cycles/errors");

const input = { name: "Cycle 4", startsAt: "2026-09-28", endsAt: "2026-10-11" };

beforeEach(() => vi.clearAllMocks());

describe("createCycleAction", () => {
  it("is admin-only", async () => {
    requireUser.mockResolvedValue({ id: "u1", role: "MEMBER" });
    expect(await createCycleAction(input)).toEqual({ ok: false, error: "Only admins can create cycles." });
    expect(service.createCycle).not.toHaveBeenCalled();
  });

  describe("for admins", () => {
    beforeEach(() => requireUser.mockResolvedValue({ id: "u1", role: "ADMIN" }));

    it("validates input before calling the service", async () => {
      const result = await createCycleAction({ ...input, endsAt: "2026-09-01" });
      expect(result).toEqual({ ok: false, error: "The end date can't be before the start date" });
      expect(service.createCycle).not.toHaveBeenCalled();
    });

    it("creates the cycle and revalidates every view that lists cycles", async () => {
      service.createCycle.mockResolvedValue({ id: "c4", number: 4, name: "Cycle 4" });

      expect(await createCycleAction(input)).toEqual({ ok: true, data: { id: "c4", name: "Cycle 4" } });
      expect(service.createCycle).toHaveBeenCalledWith(input);
      expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    });

    it("returns an overlap as a user-facing message", async () => {
      service.createCycle.mockRejectedValue(new CycleOverlapError("Cycle 3"));
      const result = await createCycleAction(input);
      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toContain("Cycle 3");
    });
  });
});
