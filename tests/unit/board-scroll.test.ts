import { describe, expect, it } from "vitest";

import { intersectionRatio, scrollOffsetFor } from "@/features/issues/board-scroll";

describe("scrollOffsetFor", () => {
  it("keeps the scroll position when the target is already at the inset", () => {
    expect(scrollOffsetFor(0, 16, 0)).toBe(0);
  });

  it("scrolls right by the distance past the inset when the target is further along", () => {
    expect(scrollOffsetFor(0, 300, 0)).toBe(284);
  });

  it("scrolls left when the target sits before the container's start edge", () => {
    expect(scrollOffsetFor(0, -50, 100)).toBe(34);
  });

  it("adds the delta on top of a non-zero current scroll position", () => {
    expect(scrollOffsetFor(50, 400, 200)).toBe(534);
  });
});

describe("intersectionRatio", () => {
  it("is 1 when the target is fully inside the container", () => {
    expect(intersectionRatio(0, 400, 50, 350)).toBe(1);
  });

  it("is 0 when the target is entirely outside the container", () => {
    expect(intersectionRatio(0, 400, 500, 800)).toBe(0);
  });

  it("is the overlapping share of the target's own width when partially visible", () => {
    // target is 200px wide (300..500), only 300..400 (100px) sits inside the container
    expect(intersectionRatio(0, 400, 300, 500)).toBe(0.5);
  });

  it("returns 0 for a zero-width target instead of dividing by zero", () => {
    expect(intersectionRatio(0, 400, 100, 100)).toBe(0);
  });
});
