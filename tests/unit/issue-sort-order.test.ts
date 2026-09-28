import { describe, expect, it } from "vitest";

import { midpointSortOrder } from "@/features/issues/domain";

describe("midpointSortOrder", () => {
  it("returns 0 for the first card in an empty column", () => {
    expect(midpointSortOrder(null, null)).toBe(0);
  });

  it("goes below the top card when dropped at the top", () => {
    expect(midpointSortOrder(null, 5)).toBe(4);
  });

  it("goes above the bottom card when dropped at the bottom", () => {
    expect(midpointSortOrder(5, null)).toBe(6);
  });

  it("splits the gap when dropped between two cards", () => {
    expect(midpointSortOrder(4, 6)).toBe(5);
    expect(midpointSortOrder(1, 2)).toBe(1.5);
  });

  it("handles negative sort orders the same way", () => {
    expect(midpointSortOrder(-3, -1)).toBe(-2);
    expect(midpointSortOrder(null, -1)).toBe(-2);
  });
});
