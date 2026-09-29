import { describe, expect, it } from "vitest";

import { completedAtAfterTransition, STATUS_ORDER } from "@/features/issues/domain";

const now = new Date("2026-09-28T12:00:00.000Z");
const earlier = new Date("2026-09-20T09:30:00.000Z");

describe("completedAtAfterTransition", () => {
  it.each(STATUS_ORDER.filter((status) => status !== "DONE"))("entering DONE from %s stamps now", (from) => {
    expect(completedAtAfterTransition(from, "DONE", null, now)).toEqual(now);
  });

  it.each(STATUS_ORDER.filter((status) => status !== "DONE"))("leaving DONE for %s clears completedAt", (to) => {
    expect(completedAtAfterTransition("DONE", to, earlier, now)).toBeNull();
  });

  it("staying in DONE keeps the original completion time", () => {
    expect(completedAtAfterTransition("DONE", "DONE", earlier, now)).toEqual(earlier);
  });

  it("repairs a DONE issue that is missing its completion time", () => {
    expect(completedAtAfterTransition("DONE", "DONE", null, now)).toEqual(now);
  });

  it("moves between open statuses without a completion time", () => {
    expect(completedAtAfterTransition("TODO", "IN_PROGRESS", null, now)).toBeNull();
    expect(completedAtAfterTransition("IN_REVIEW", "CANCELED", null, now)).toBeNull();
  });

  it("clears a stale completion time on a non-DONE issue", () => {
    expect(completedAtAfterTransition("TODO", "IN_PROGRESS", earlier, now)).toBeNull();
  });

  it("stamps issues created directly in DONE", () => {
    expect(completedAtAfterTransition(null, "DONE", null, now)).toEqual(now);
    expect(completedAtAfterTransition(null, "BACKLOG", null, now)).toBeNull();
  });
});
