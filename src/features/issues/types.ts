// Serializable view models passed from server components to client components.
// Dates are ISO strings; calendar dates (dueDate) are YYYY-MM-DD.
import type { ActivityType, PullRequestState } from "@/generated/prisma/enums";

import type { IssuePriority, IssueStatus } from "./domain";

export type UserOption = {
  id: string;
  name: string;
  image: string | null;
  githubLogin: string | null;
};

export type LabelOption = { id: string; name: string; color: string };

export type CycleOption = { id: string; name: string; number: number; startsAt: string; endsAt: string };

export type IssueOptions = {
  users: UserOption[];
  labels: LabelOption[];
  cycles: CycleOption[];
};

/** Minimal shape for command palette search results (FR-12). */
export type IssueSearchResult = {
  id: string;
  identifier: string;
  title: string;
  status: IssueStatus;
};

/** What the command palette needs to act on the open issue. */
export type IssueSummary = { id: string; status: IssueStatus; cycleId: string | null };

export type IssueListItem = {
  id: string;
  identifier: string;
  number: number;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  estimate: number | null;
  dueDate: string | null;
  sortOrder: number;
  assignee: UserOption | null;
  cycle: { id: string; name: string } | null;
  labels: LabelOption[];
};

export type IssueDetail = IssueListItem & {
  description: string | null;
  creator: UserOption;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  pullRequests: LinkedPullRequest[];
  timeline: TimelineEntry[];
};

/** A pull request linked by the GitHub webhook (FR-15). `repo` is "owner/name". */
export type LinkedPullRequest = {
  id: string;
  repo: string;
  number: number;
  url: string;
  state: PullRequestState;
};

export type TimelineEntry =
  | { kind: "comment"; id: string; createdAt: string; author: UserOption; body: string }
  | {
      kind: "activity";
      id: string;
      createdAt: string;
      /** null = GitHub (webhook). */
      actor: UserOption | null;
      type: ActivityType;
      field: string | null;
      fromValue: string | null;
      toValue: string | null;
      /** The pull request behind a GitHub change. */
      pullRequest: Pick<LinkedPullRequest, "repo" | "number" | "url"> | null;
    };
