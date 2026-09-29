import { describe, expect, it } from "vitest";

import { isHandledAction, planPullRequestEvent, shouldMove } from "@/features/github/domain";
import { MAX_REFERENCES, parseClosingReferences, parseReferences } from "@/features/github/references";
import { pullRequestEventSchema, type PullRequestEvent } from "@/features/github/schemas";

describe("parseReferences", () => {
  it("finds references in the title, body and branch, in that order", () => {
    expect(parseReferences("ENG-3: fix login", "Relates to ENG-9.", "eng-12-fix-login")).toEqual([
      "ENG-3",
      "ENG-9",
      "ENG-12",
    ]);
  });

  it("is case-insensitive and normalizes to ENG-<n>", () => {
    expect(parseReferences("eng-4 and Eng-5", null, "main")).toEqual(["ENG-4", "ENG-5"]);
  });

  it("reads branch names with a prefix path", () => {
    expect(parseReferences("Fix", null, "feat/eng-42-login")).toEqual(["ENG-42"]);
  });

  it("deduplicates across sources", () => {
    expect(parseReferences("ENG-7: x", "Closes ENG-7", "eng-7-x")).toEqual(["ENG-7"]);
  });

  it("respects word boundaries on both sides", () => {
    expect(parseReferences("XENG-4 ENG-420 ENG-4a", null, "")).toEqual(["ENG-420"]);
    expect(parseReferences("(ENG-4)", "see ENG-5.", "")).toEqual(["ENG-4", "ENG-5"]);
  });

  it("ignores zero, leading zeros, other team keys and a missing body", () => {
    expect(parseReferences("ENG-0 ENG-012 OPS-3", null, "develop")).toEqual([]);
  });

  it(`stops after ${MAX_REFERENCES} issues`, () => {
    const body = Array.from({ length: 30 }, (_, index) => `ENG-${index + 1}`).join(" ");
    const refs = parseReferences("", body, "");
    expect(refs).toHaveLength(MAX_REFERENCES);
    expect(refs.at(-1)).toBe(`ENG-${MAX_REFERENCES}`);
  });
});

describe("parseClosingReferences", () => {
  it("accepts Closes and Fixes in any case", () => {
    expect(parseClosingReferences("", "closes ENG-1\nFIXES eng-2\nFixes ENG-3")).toEqual(["ENG-1", "ENG-2", "ENG-3"]);
  });

  it("reads the title as well as the body", () => {
    expect(parseClosingReferences("Fixes ENG-8: crash", null)).toEqual(["ENG-8"]);
  });

  it("ignores plain mentions and other verbs", () => {
    expect(parseClosingReferences("ENG-4: fix", "Relates to ENG-5. Resolves ENG-6. Closed ENG-7.")).toEqual([]);
  });

  it("needs the keyword as a whole word", () => {
    expect(parseClosingReferences("", "encloses ENG-4, prefixes ENG-5")).toEqual([]);
  });
});

function event(action: string, pr: Partial<PullRequestEvent["pull_request"]> = {}): PullRequestEvent {
  return pullRequestEventSchema.parse({
    action,
    pull_request: {
      number: 12,
      title: "ENG-7: Fix login",
      body: "Closes ENG-8",
      html_url: "https://github.com/acme/orbit/pull/12",
      draft: false,
      merged: false,
      head: { ref: "eng-7-fix-login" },
      ...pr,
    },
    repository: { full_name: "acme/orbit" },
  });
}

describe("planPullRequestEvent", () => {
  it.each(["opened", "reopened", "ready_for_review"])("%s links every reference and moves to In Review", (action) => {
    expect(planPullRequestEvent(event(action))).toEqual({
      state: "OPEN",
      targets: ["ENG-7", "ENG-8"],
      moveTo: "IN_REVIEW",
    });
  });

  it("links a draft without moving it", () => {
    expect(planPullRequestEvent(event("opened", { draft: true }))).toMatchObject({ moveTo: null, targets: ["ENG-7", "ENG-8"] });
  });

  it("moves only the closing references to Done on merge", () => {
    expect(planPullRequestEvent(event("closed", { merged: true }))).toEqual({
      state: "MERGED",
      targets: ["ENG-8"],
      moveTo: "DONE",
    });
  });

  it("closes links without touching issues when a PR is closed unmerged", () => {
    expect(planPullRequestEvent(event("closed", { merged: false }))).toEqual({ state: "CLOSED", targets: [], moveTo: null });
  });

  it.each(["edited", "synchronize", "labeled", "converted_to_draft"])("ignores %s", (action) => {
    expect(planPullRequestEvent(event(action))).toBeNull();
  });
});

describe("isHandledAction", () => {
  // The route drops unhandled actions before the planner runs; the two must never disagree.
  it.each([
    "opened", "reopened", "ready_for_review", "closed", "edited", "synchronize", "labeled",
    "converted_to_draft", "assigned", "review_requested", "auto_merge_enabled",
  ])("agrees with planPullRequestEvent for %s", (action) => {
    expect(isHandledAction(action)).toBe(planPullRequestEvent(event(action)) !== null);
  });
});

describe("shouldMove", () => {
  it("moves work that hasn't reached review into In Review", () => {
    expect(shouldMove("BACKLOG", "IN_REVIEW")).toBe(true);
    expect(shouldMove("TODO", "IN_REVIEW")).toBe(true);
    expect(shouldMove("IN_PROGRESS", "IN_REVIEW")).toBe(true);
  });

  it("never moves Done or Canceled issues back to In Review", () => {
    expect(shouldMove("IN_REVIEW", "IN_REVIEW")).toBe(false);
    expect(shouldMove("DONE", "IN_REVIEW")).toBe(false);
    expect(shouldMove("CANCELED", "IN_REVIEW")).toBe(false);
  });

  it("moves to Done from any other status", () => {
    expect(shouldMove("CANCELED", "DONE")).toBe(true);
    expect(shouldMove("IN_REVIEW", "DONE")).toBe(true);
    expect(shouldMove("DONE", "DONE")).toBe(false);
  });
});
