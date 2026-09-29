// Pure issue rules: identifiers, status transitions, branch names and activity diffs.
// No Prisma or server-only imports, so this module is unit tested and safe in client components.
import { IssuePriority, IssueStatus } from "@/generated/prisma/enums";

export { IssuePriority, IssueStatus };

export const TEAM_KEY = "ENG";

// ─── Statuses and priorities ─────────────────────────────

/** Workflow order: board columns and pickers. */
export const STATUS_ORDER: readonly IssueStatus[] = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
  "CANCELED",
];

/** List view groups: active work first, closed work last (Linear's default). */
export const LIST_GROUP_ORDER: readonly IssueStatus[] = [
  "IN_REVIEW",
  "IN_PROGRESS",
  "TODO",
  "BACKLOG",
  "DONE",
  "CANCELED",
];

export const STATUS_LABELS: Record<IssueStatus, string> = {
  BACKLOG: "Backlog",
  TODO: "Todo",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  DONE: "Done",
  CANCELED: "Canceled",
};

/** Picker order: most urgent first, "No priority" first as the neutral choice. */
export const PRIORITY_ORDER: readonly IssuePriority[] = ["NO_PRIORITY", "URGENT", "HIGH", "MEDIUM", "LOW"];

export const PRIORITY_LABELS: Record<IssuePriority, string> = {
  NO_PRIORITY: "No priority",
  URGENT: "Urgent",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const ESTIMATE_OPTIONS = [0, 1, 2, 3, 5, 8, 13] as const;

export function isIssueStatus(value: string): value is IssueStatus {
  return Object.hasOwn(IssueStatus, value);
}

export function isIssuePriority(value: string): value is IssuePriority {
  return Object.hasOwn(IssuePriority, value);
}

// ─── Identifiers (ADR-8) ─────────────────────────────────

export function formatIdentifier(teamKey: string, number: number): string {
  if (!Number.isInteger(number) || number < 1) throw new Error(`Invalid issue number: ${number}`);
  return `${teamKey}-${number}`;
}

export const IDENTIFIER_PATTERN = /^[A-Z][A-Z0-9]*-[1-9]\d*$/;

/** The one DB call identifier generation needs; a Prisma transaction client satisfies it. */
export type TeamCounterClient = {
  team: {
    update(args: {
      where: { key: string };
      data: { issueCounter: { increment: number } };
      select: { id: true; key: true; issueCounter: true };
    }): Promise<{ id: string; key: string; issueCounter: number }>;
  };
};

/**
 * Reserves the next issue number. Must run inside the transaction that inserts the issue:
 * the atomic `UPDATE … SET issue_counter = issue_counter + 1 RETURNING` locks the team row
 * until commit, so concurrent creators never read the same value. Never use MAX() + 1.
 */
export async function allocateIssueIdentifier(tx: TeamCounterClient, teamKey: string = TEAM_KEY) {
  const team = await tx.team.update({
    where: { key: teamKey },
    data: { issueCounter: { increment: 1 } },
    select: { id: true, key: true, issueCounter: true },
  });
  return {
    teamId: team.id,
    number: team.issueCounter,
    identifier: formatIdentifier(team.key, team.issueCounter),
  };
}

// ─── Status transitions (FR-04) ──────────────────────────

/**
 * The `completedAt` an issue should have after moving from `from` (null when creating) to `to`.
 * Entering DONE stamps `now`; staying in DONE keeps the original stamp; leaving DONE clears it.
 */
export function completedAtAfterTransition(
  from: IssueStatus | null,
  to: IssueStatus,
  currentCompletedAt: Date | null,
  now: Date,
): Date | null {
  if (to !== "DONE") return null;
  if (from === "DONE") return currentCompletedAt ?? now;
  return now;
}

// ─── Board ordering (FR-07, ADR-7) ───────────────────────

/**
 * `sortOrder` for an item dropped between `prevSortOrder` (the item above, or null at the top
 * of the column) and `nextSortOrder` (the item below, or null at the bottom). One row update
 * per move: every other row keeps its existing `sortOrder`.
 */
export function midpointSortOrder(prevSortOrder: number | null, nextSortOrder: number | null): number {
  if (prevSortOrder === null && nextSortOrder === null) return 0;
  if (prevSortOrder === null) return nextSortOrder! - 1;
  if (nextSortOrder === null) return prevSortOrder + 1;
  return (prevSortOrder + nextSortOrder) / 2;
}

// ─── Git branch name (FR-14) ─────────────────────────────

export const BRANCH_SLUG_MAX_LENGTH = 40;

/** Lowercase ASCII slug of `text`, at most `maxLength` chars, cut at a word boundary when possible. */
export function slugify(text: string, maxLength: number = BRANCH_SLUG_MAX_LENGTH): string {
  const slug = text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // strip accents: "café" → "cafe"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (slug.length <= maxLength) return slug;

  const cut = slug.slice(0, maxLength);
  // If the cut landed mid-word, drop the partial word (unless it is the only word).
  const endsOnBoundary = slug[maxLength] === "-";
  const lastHyphen = cut.lastIndexOf("-");
  const trimmed = endsOnBoundary || lastHyphen === -1 ? cut : cut.slice(0, lastHyphen);
  return trimmed.replace(/-+$/, "");
}

/** `eng-42-fix-login-redirect`. Falls back to the identifier alone when the title has no slug. */
export function branchName(identifier: string, title: string): string {
  const prefix = identifier.toLowerCase();
  const slug = slugify(title);
  return slug ? `${prefix}-${slug}` : prefix;
}

// ─── Activity log (FR-09) ────────────────────────────────

export const ACTIVITY_FIELDS = [
  "title",
  "description",
  "status",
  "priority",
  "assignee",
  "labels",
  "estimate",
  "cycle",
  "dueDate",
] as const;

export type ActivityField = (typeof ACTIVITY_FIELDS)[number];

export function isActivityField(value: string | null): value is ActivityField {
  return value !== null && (ACTIVITY_FIELDS as readonly string[]).includes(value);
}

/** Everything the activity log tracks, in the form it is stored. */
export type IssueSnapshot = {
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  estimate: number | null;
  dueDate: string | null; // YYYY-MM-DD
  assignee: { id: string; name: string } | null;
  cycle: { id: string; name: string } | null;
  labels: { id: string; name: string }[];
};

export type FieldChange = {
  field: ActivityField;
  fromValue: string | null;
  toValue: string | null;
};

function labelKey(labels: IssueSnapshot["labels"]) {
  return labels
    .map((label) => label.id)
    .sort()
    .join(",");
}

/** Label names are stored as a JSON array so names with any character round-trip. */
export function encodeLabelNames(labels: IssueSnapshot["labels"]): string {
  return JSON.stringify(labels.map((label) => label.name).sort((a, b) => a.localeCompare(b)));
}

export function decodeLabelNames(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/**
 * One change per field that differs. Values are snapshots (names, not ids) so the log stays
 * readable if a user or cycle is later renamed or deleted. Descriptions are logged without values.
 */
export function diffIssue(before: IssueSnapshot, after: IssueSnapshot): FieldChange[] {
  const changes: FieldChange[] = [];
  const push = (field: ActivityField, fromValue: string | null, toValue: string | null) =>
    changes.push({ field, fromValue, toValue });

  if (before.title !== after.title) push("title", before.title, after.title);
  if ((before.description ?? "") !== (after.description ?? "")) push("description", null, null);
  if (before.status !== after.status) push("status", before.status, after.status);
  if (before.priority !== after.priority) push("priority", before.priority, after.priority);
  if (before.assignee?.id !== after.assignee?.id) {
    push("assignee", before.assignee?.name ?? null, after.assignee?.name ?? null);
  }
  if (labelKey(before.labels) !== labelKey(after.labels)) {
    push("labels", encodeLabelNames(before.labels), encodeLabelNames(after.labels));
  }
  if (before.estimate !== after.estimate) {
    push("estimate", before.estimate?.toString() ?? null, after.estimate?.toString() ?? null);
  }
  if (before.cycle?.id !== after.cycle?.id) push("cycle", before.cycle?.name ?? null, after.cycle?.name ?? null);
  if (before.dueDate !== after.dueDate) push("dueDate", before.dueDate, after.dueDate);

  return changes;
}

// ─── Dates ───────────────────────────────────────────────

/** `@db.Date` columns come back as UTC midnight; this keeps them as calendar dates. */
export function toDateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

export function fromDateOnly(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}
