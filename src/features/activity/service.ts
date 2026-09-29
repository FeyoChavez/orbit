import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { FieldChange } from "@/features/issues/domain";

// Writers take the caller's transaction client: activity is always written in the same
// transaction as the change it describes, never after it.

/** Where a change came from. `pullRequestId` is set for changes made by the GitHub webhook (FR-15). */
export type ActivitySource = { pullRequestId?: string };

export async function recordIssueCreated(tx: Prisma.TransactionClient, issueId: string, actorId: string | null) {
  await tx.activity.create({ data: { issueId, actorId, type: "ISSUE_CREATED" } });
}

export async function recordFieldChanges(
  tx: Prisma.TransactionClient,
  issueId: string,
  actorId: string | null,
  changes: FieldChange[],
  source: ActivitySource = {},
) {
  if (changes.length === 0) return;
  await tx.activity.createMany({
    data: changes.map((change) => ({
      issueId,
      actorId,
      type: "FIELD_CHANGED" as const,
      field: change.field,
      fromValue: change.fromValue,
      toValue: change.toValue,
      ...(source.pullRequestId && { pullRequestId: source.pullRequestId }),
    })),
  });
}

/** GitHub linked a pull request to the issue. `toValue` keeps a readable `owner/repo#n` snapshot. */
export async function recordPullRequestLinked(
  tx: Prisma.TransactionClient,
  issueId: string,
  pullRequest: { id: string; repo: string; number: number },
) {
  await tx.activity.create({
    data: {
      issueId,
      actorId: null,
      type: "PR_LINKED",
      toValue: `${pullRequest.repo}#${pullRequest.number}`,
      pullRequestId: pullRequest.id,
    },
  });
}
