import "server-only";

import { cache } from "react";

import { recordFieldChanges, recordIssueCreated, type ActivitySource } from "@/features/activity/service";
import { mergeTimeline } from "@/features/activity/timeline";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

import {
  allocateIssueIdentifier,
  completedAtAfterTransition,
  diffIssue,
  fromDateOnly,
  TEAM_KEY,
  toDateOnly,
  type IssueSnapshot,
} from "./domain";
import { InvalidReferenceError, IssueNotFoundError } from "./errors";
import { UNASSIGNED, type IssueFilters } from "./filters";
import type { CreateIssueData, IssuePatch } from "./schemas";
import type {
  IssueDetail,
  IssueListItem,
  IssueOptions,
  IssueSearchResult,
  IssueSummary,
  UserOption,
} from "./types";

// ─── Shapes ──────────────────────────────────────────────

const userSelect = { id: true, name: true, image: true, githubLogin: true } satisfies Prisma.UserSelect;
const labelSelect = { id: true, name: true, color: true } satisfies Prisma.LabelSelect;

const listSelect = {
  id: true,
  identifier: true,
  number: true,
  title: true,
  status: true,
  priority: true,
  estimate: true,
  dueDate: true,
  sortOrder: true,
  assignee: { select: userSelect },
  cycle: { select: { id: true, name: true } },
  labels: { select: { label: { select: labelSelect } }, orderBy: { label: { name: "asc" } } },
} satisfies Prisma.IssueSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;
type ListRow = Prisma.IssueGetPayload<{ select: typeof listSelect }>;

function toUserOption(user: UserRow): UserOption {
  return {
    id: user.id,
    name: user.name ?? user.githubLogin ?? "Unknown user",
    image: user.image,
    githubLogin: user.githubLogin,
  };
}

function toListItem(row: ListRow): IssueListItem {
  return {
    id: row.id,
    identifier: row.identifier,
    number: row.number,
    title: row.title,
    status: row.status,
    priority: row.priority,
    estimate: row.estimate,
    dueDate: toDateOnly(row.dueDate),
    sortOrder: row.sortOrder,
    assignee: row.assignee ? toUserOption(row.assignee) : null,
    cycle: row.cycle,
    labels: row.labels.map(({ label }) => label),
  };
}

// ─── Reads ───────────────────────────────────────────────

const LIST_LIMIT = 1_000;

export async function listIssues(filters: IssueFilters): Promise<IssueListItem[]> {
  const and: Prisma.IssueWhereInput[] = [];

  if (filters.assignee.length > 0) {
    const logins = filters.assignee.filter((value) => value !== UNASSIGNED);
    const or: Prisma.IssueWhereInput[] = [];
    if (logins.length > 0) or.push({ assignee: { githubLogin: { in: logins } } });
    if (filters.assignee.includes(UNASSIGNED)) or.push({ assigneeId: null });
    and.push({ OR: or });
  }

  if (filters.q) {
    const or: Prisma.IssueWhereInput[] = [
      { title: { contains: filters.q, mode: "insensitive" } },
      { identifier: { equals: filters.q.toUpperCase() } },
    ];
    if (/^\d{1,9}$/.test(filters.q)) or.push({ number: Number(filters.q) });
    and.push({ OR: or });
  }

  const rows = await db.issue.findMany({
    where: {
      team: { key: TEAM_KEY },
      ...(filters.status.length > 0 && { status: { in: filters.status } }),
      ...(filters.priority.length > 0 && { priority: { in: filters.priority } }),
      ...(filters.label.length > 0 && { labels: { some: { label: { name: { in: filters.label } } } } }),
      AND: and,
    },
    select: listSelect,
    orderBy: [{ sortOrder: "asc" }, { number: "desc" }],
    take: LIST_LIMIT,
  });
  return rows.map(toListItem);
}

export async function getIssueDetail(identifier: string): Promise<IssueDetail | null> {
  const row = await db.issue.findUnique({
    where: { identifier },
    select: {
      ...listSelect,
      description: true,
      completedAt: true,
      createdAt: true,
      updatedAt: true,
      creator: { select: userSelect },
      comments: { select: { id: true, body: true, createdAt: true, author: { select: userSelect } } },
      activities: {
        select: {
          id: true,
          type: true,
          field: true,
          fromValue: true,
          toValue: true,
          createdAt: true,
          actor: { select: userSelect },
          pullRequest: { select: { repo: true, number: true, url: true } },
        },
      },
      pullRequests: {
        select: { id: true, repo: true, number: true, url: true, state: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!row) return null;

  return {
    ...toListItem(row),
    description: row.description,
    creator: toUserOption(row.creator),
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    pullRequests: row.pullRequests,
    timeline: mergeTimeline([
      ...row.comments.map((comment) => ({
        kind: "comment" as const,
        id: comment.id,
        createdAt: comment.createdAt.toISOString(),
        author: toUserOption(comment.author),
        body: comment.body,
      })),
      ...row.activities.map((activity) => ({
        kind: "activity" as const,
        id: activity.id,
        createdAt: activity.createdAt.toISOString(),
        actor: activity.actor ? toUserOption(activity.actor) : null,
        type: activity.type,
        field: activity.field,
        fromValue: activity.fromValue,
        toValue: activity.toValue,
        pullRequest: activity.pullRequest,
      })),
    ]),
  };
}

const SEARCH_LIMIT = 8;

/** Command palette "jump to issue" (FR-12): identifier or title match, most recent first. */
export async function searchIssues(query: string): Promise<IssueSearchResult[]> {
  const or: Prisma.IssueWhereInput[] = [
    { title: { contains: query, mode: "insensitive" } },
    { identifier: { contains: query, mode: "insensitive" } },
  ];

  const rows = await db.issue.findMany({
    where: { team: { key: TEAM_KEY }, OR: or },
    select: { id: true, identifier: true, title: true, status: true },
    orderBy: { number: "desc" },
    take: SEARCH_LIMIT,
  });
  return rows;
}

/**
 * Command palette actions on the open issue (FR-12 status, FR-11 cycle): an exact identifier lookup.
 * `searchIssues`'s `contains` match and 8-row cap can't be reused here — a low-numbered
 * identifier like ENG-1 is a substring of every ENG-1x/ENG-100+ issue and would get pushed out.
 */
export async function getIssueSummary(identifier: string): Promise<IssueSummary | null> {
  return db.issue.findUnique({ where: { identifier }, select: { id: true, status: true, cycleId: true } });
}

/** The issues of one cycle, in list order (FR-11 cycle page). */
export async function listIssuesInCycle(cycleId: string): Promise<IssueListItem[]> {
  const rows = await db.issue.findMany({
    where: { team: { key: TEAM_KEY }, cycleId },
    select: listSelect,
    orderBy: [{ sortOrder: "asc" }, { number: "desc" }],
    take: LIST_LIMIT,
  });
  return rows.map(toListItem);
}

/** Choices for the assignee, label and cycle pickers. Deduplicated per request. */
export const getIssueOptions = cache(async (): Promise<IssueOptions> => {
  const [users, labels, cycles] = await Promise.all([
    db.user.findMany({ select: userSelect, orderBy: [{ name: "asc" }, { githubLogin: "asc" }] }),
    db.label.findMany({ where: { team: { key: TEAM_KEY } }, select: labelSelect, orderBy: { name: "asc" } }),
    db.cycle.findMany({
      where: { team: { key: TEAM_KEY } },
      select: { id: true, name: true, number: true, startsAt: true, endsAt: true },
      orderBy: { number: "desc" },
    }),
  ]);
  return {
    users: users.map(toUserOption),
    labels,
    cycles: cycles.map((cycle) => ({
      ...cycle,
      startsAt: toDateOnly(cycle.startsAt)!,
      endsAt: toDateOnly(cycle.endsAt)!,
    })),
  };
});

// ─── Writes ──────────────────────────────────────────────

type ReferenceInput = { assigneeId?: string | null; cycleId?: string | null; labelIds?: string[] };

/** Loads the referenced rows (for validation and activity snapshots). `undefined` = not being set. */
async function resolveReferences(tx: Prisma.TransactionClient, teamId: string, input: ReferenceInput) {
  const { assigneeId, cycleId, labelIds } = input;

  const resolveAssignee = async () => {
    if (assigneeId == null) return assigneeId; // undefined (unchanged) or null (cleared)
    const user = await tx.user.findUnique({ where: { id: assigneeId }, select: userSelect });
    if (!user) throw new InvalidReferenceError("assignee");
    return { id: user.id, name: toUserOption(user).name };
  };
  const resolveCycle = async () => {
    if (cycleId == null) return cycleId;
    const cycle = await tx.cycle.findFirst({ where: { id: cycleId, teamId }, select: { id: true, name: true } });
    if (!cycle) throw new InvalidReferenceError("cycle");
    return cycle;
  };
  const resolveLabels = async () => {
    if (!labelIds) return undefined;
    if (labelIds.length === 0) return [];
    const unique = [...new Set(labelIds)];
    const labels = await tx.label.findMany({ where: { id: { in: unique }, teamId }, select: { id: true, name: true } });
    if (labels.length !== unique.length) throw new InvalidReferenceError("label");
    return labels;
  };

  // Sequential on purpose: a transaction is one connection, and pg does not run queries in parallel on it.
  const assignee = await resolveAssignee();
  const cycle = await resolveCycle();
  const labels = await resolveLabels();
  return { assignee, cycle, labels };
}

export async function createIssue(actorId: string, input: CreateIssueData) {
  return db.$transaction(async (tx) => {
    // ADR-8: the counter row is locked until this transaction commits.
    const { teamId, number, identifier } = await allocateIssueIdentifier(tx);
    await resolveReferences(tx, teamId, input);

    // New issues go to the top of their status column (ADR-7: float sort order).
    const { _min } = await tx.issue.aggregate({
      where: { teamId, status: input.status },
      _min: { sortOrder: true },
    });

    const issue = await tx.issue.create({
      data: {
        teamId,
        number,
        identifier,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        estimate: input.estimate,
        dueDate: fromDateOnly(input.dueDate),
        completedAt: completedAtAfterTransition(null, input.status, null, new Date()),
        sortOrder: (_min.sortOrder ?? 1) - 1,
        assigneeId: input.assigneeId,
        creatorId: actorId,
        cycleId: input.cycleId,
        labels: { create: [...new Set(input.labelIds)].map((labelId) => ({ labelId })) },
      },
      select: { id: true, identifier: true },
    });

    await recordIssueCreated(tx, issue.id, actorId);
    return issue;
  });
}

/**
 * Applies a partial update and logs one activity row per changed field, in one transaction.
 * The issue row is locked first so concurrent edits log accurate "from" values.
 */
export async function updateIssue(actorId: string | null, issueId: string, patch: IssuePatch) {
  return db.$transaction((tx) => applyIssuePatch(tx, actorId, issueId, patch));
}

/**
 * `updateIssue` inside a caller's transaction, for services that change several things atomically
 * (the GitHub webhook, FR-15). `source` is stored on the activity rows it writes.
 */
export async function applyIssuePatch(
  tx: Prisma.TransactionClient,
  actorId: string | null,
  issueId: string,
  patch: IssuePatch,
  source?: ActivitySource,
) {
  await tx.$queryRaw`SELECT 1 FROM issues WHERE id = ${issueId} FOR UPDATE`;
  const before = await tx.issue.findUnique({
    where: { id: issueId },
    select: {
      teamId: true,
      identifier: true,
      title: true,
      description: true,
      status: true,
      priority: true,
      estimate: true,
      dueDate: true,
      completedAt: true,
      assignee: { select: { id: true, name: true, githubLogin: true } },
      cycle: { select: { id: true, name: true } },
      labels: { select: { label: { select: { id: true, name: true } } } },
    },
  });
  if (!before) throw new IssueNotFoundError();

  const refs = await resolveReferences(tx, before.teamId, patch);
  const current: IssueSnapshot = {
    title: before.title,
    description: before.description,
    status: before.status,
    priority: before.priority,
    estimate: before.estimate,
    dueDate: toDateOnly(before.dueDate),
    assignee: before.assignee && {
      id: before.assignee.id,
      name: before.assignee.name ?? before.assignee.githubLogin ?? "Unknown user",
    },
    cycle: before.cycle,
    labels: before.labels.map(({ label }) => label),
  };
  const next: IssueSnapshot = {
    title: patch.title ?? current.title,
    description: patch.description !== undefined ? patch.description : current.description,
    status: patch.status ?? current.status,
    priority: patch.priority ?? current.priority,
    estimate: patch.estimate !== undefined ? patch.estimate : current.estimate,
    dueDate: patch.dueDate !== undefined ? patch.dueDate : current.dueDate,
    assignee: refs.assignee !== undefined ? refs.assignee : current.assignee,
    cycle: refs.cycle !== undefined ? refs.cycle : current.cycle,
    labels: refs.labels ?? current.labels,
  };

  const changes = diffIssue(current, next);
  const reordering = patch.sortOrder !== undefined;
  if (changes.length === 0 && !reordering) return { identifier: before.identifier, changed: false };

  const data: Prisma.IssueUncheckedUpdateInput = {};
  // The client computes the midpoint (ADR-7) from the neighbors it last saw and the server
  // writes it as given, trusting the FOR UPDATE lock above to serialize concurrent moves of
  // *this* row. Two different rows dropped into the same gap at once can still compute
  // overlapping values — acceptable for single-team MVP usage, not reconciled server-side.
  if (reordering) data.sortOrder = patch.sortOrder;
  for (const { field } of changes) {
    switch (field) {
      case "title":
        data.title = next.title;
        break;
      case "description":
        data.description = next.description;
        break;
      case "priority":
        data.priority = next.priority;
        break;
      case "estimate":
        data.estimate = next.estimate;
        break;
      case "status":
        data.status = next.status;
        data.completedAt = completedAtAfterTransition(current.status, next.status, before.completedAt, new Date());
        break;
      case "dueDate":
        data.dueDate = fromDateOnly(next.dueDate);
        break;
      case "assignee":
        data.assigneeId = next.assignee?.id ?? null;
        break;
      case "cycle":
        data.cycleId = next.cycle?.id ?? null;
        break;
      case "labels":
        data.labels = { deleteMany: {}, create: next.labels.map((label) => ({ labelId: label.id })) };
        break;
    }
  }

  await tx.issue.update({ where: { id: issueId }, data });
  await recordFieldChanges(tx, issueId, actorId, changes, source);
  return { identifier: before.identifier, changed: true };
}

export async function deleteIssue(issueId: string) {
  // Comments, labels, activity and PR links cascade. The counter never goes back (gap-tolerant).
  const deleted = await db.issue.deleteMany({ where: { id: issueId } });
  if (deleted.count === 0) throw new IssueNotFoundError();
}
