import { describe, expect, it } from "vitest";

import { createCycleSchema } from "@/features/cycles/schemas";

describe("createCycleSchema", () => {
  it("trims the name and accepts a valid range", () => {
    expect(createCycleSchema.parse({ name: "  Cycle 4 ", startsAt: "2026-09-28", endsAt: "2026-10-11" })).toEqual({
      name: "Cycle 4",
      startsAt: "2026-09-28",
      endsAt: "2026-10-11",
    });
  });

  it("accepts a one-day cycle", () => {
    expect(createCycleSchema.safeParse({ name: "Hotfix day", startsAt: "2026-09-28", endsAt: "2026-09-28" }).success).toBe(
      true,
    );
  });

  it("rejects an end date before the start date, on the end field", () => {
    const result = createCycleSchema.safeParse({ name: "Cycle 4", startsAt: "2026-10-11", endsAt: "2026-09-28" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["endsAt"],
      message: "The end date can't be before the start date",
    });
  });

  it("rejects a blank or too-long name", () => {
    expect(createCycleSchema.safeParse({ name: "   ", startsAt: "2026-09-28", endsAt: "2026-10-11" }).success).toBe(false);
    expect(
      createCycleSchema.safeParse({ name: "x".repeat(81), startsAt: "2026-09-28", endsAt: "2026-10-11" }).success,
    ).toBe(false);
  });

  it("rejects malformed and impossible dates", () => {
    expect(createCycleSchema.safeParse({ name: "C", startsAt: "28/09/2026", endsAt: "2026-10-11" }).success).toBe(false);
    expect(createCycleSchema.safeParse({ name: "C", startsAt: "2026-02-01", endsAt: "2026-02-31" }).success).toBe(false);
  });
});
