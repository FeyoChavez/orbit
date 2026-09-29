import "server-only";

import { IssueNotFoundError } from "@/features/issues/errors";
import { db } from "@/lib/db";

export async function addComment(authorId: string, issueId: string, body: string) {
  const issue = await db.issue.findUnique({ where: { id: issueId }, select: { id: true } });
  if (!issue) throw new IssueNotFoundError();
  return db.comment.create({ data: { issueId, authorId, body }, select: { id: true } });
}
