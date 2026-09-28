import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { FieldChange } from "@/features/issues/domain";

// Writers take the caller's transaction client: activity is always written in the same
// transaction as the change it describes, never after it.

export async function recordIssueCreated(tx: Prisma.TransactionClient, issueId: string, actorId: string | null) {
  await tx.activity.create({ data: { issueId, actorId, type: "ISSUE_CREATED" } });
}

export async function recordFieldChanges(
  tx: Prisma.TransactionClient,
  issueId: string,
  actorId: string | null,
  changes: FieldChange[],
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
    })),
  });
}
