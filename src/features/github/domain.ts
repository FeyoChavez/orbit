// Pure FR-15 rules: what a pull_request event does to linked issues. No Prisma or server-only imports.
import type { IssueStatus } from "@/features/issues/domain";
import type { PullRequestState } from "@/generated/prisma/enums";

import { parseClosingReferences, parseReferences } from "./references";
import type { PullRequestEvent } from "./schemas";

/** Actions that mean "this PR is up for review". */
const REVIEW_ACTIONS = new Set(["opened", "reopened", "ready_for_review"]);

/** Whether FR-15 does anything for this `pull_request` action; everything else is acknowledged and dropped. */
export function isHandledAction(action: string): boolean {
  return REVIEW_ACTIONS.has(action) || action === "closed";
}

/** Only work that hasn't reached review moves forward; Done and Canceled issues never move back. */
const MOVES_TO_IN_REVIEW: ReadonlySet<IssueStatus> = new Set(["BACKLOG", "TODO", "IN_PROGRESS"]);

export type PullRequestPlan = {
  /** State every link to this PR is set to. */
  state: PullRequestState;
  /** Identifiers to link (and possibly move), normalized to `ENG-<n>`. */
  targets: string[];
  /** Status the targets move to, or null to link only. */
  moveTo: IssueStatus | null;
};

/** What to do for an event, or null for actions FR-15 ignores (edited, synchronize, labeled…). */
export function planPullRequestEvent({ action, pull_request: pr }: PullRequestEvent): PullRequestPlan | null {
  if (REVIEW_ACTIONS.has(action)) {
    return {
      state: "OPEN",
      targets: parseReferences(pr.title, pr.body, pr.head.ref),
      // A draft is linked but not in review yet; `ready_for_review` moves it later.
      moveTo: pr.draft ? null : "IN_REVIEW",
    };
  }
  if (action === "closed") {
    // Closed without merging: links follow the PR state, issues stay where they are.
    if (!pr.merged) return { state: "CLOSED", targets: [], moveTo: null };
    return { state: "MERGED", targets: parseClosingReferences(pr.title, pr.body), moveTo: "DONE" };
  }
  return null;
}

/** Whether an issue currently in `current` should move to `target`. */
export function shouldMove(current: IssueStatus, target: IssueStatus): boolean {
  if (target === "IN_REVIEW") return MOVES_TO_IN_REVIEW.has(current);
  return current !== target;
}
