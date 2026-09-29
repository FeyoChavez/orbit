import "server-only";

import { recordPullRequestLinked } from "@/features/activity/service";
import type { IssueStatus } from "@/features/issues/domain";
import { applyIssuePatch } from "@/features/issues/service";
import type { Prisma } from "@/generated/prisma/client";
import type { PullRequestState } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

import { planPullRequestEvent, shouldMove } from "./domain";
import type { PullRequestEvent } from "./schemas";

export type IssueOutcome = {
  identifier: string;
  /** A new link was created by this delivery. */
  linked: boolean;
  status: { from: IssueStatus; to: IssueStatus } | null;
};

export type WebhookOutcome =
  | { result: "duplicate" }
  | { result: "ignored"; reason: string }
  | { result: "processed"; state: PullRequestState; issues: IssueOutcome[]; unknown: string[] };

type PullRequestRef = { repo: string; number: number; url: string };
type LockedIssue = { id: string; identifier: string; status: IssueStatus };

// Webhook work touches up to MAX_REFERENCES issues over the pooled connection; the Prisma
// default of 5 s is too tight for that.
const TRANSACTION_TIMEOUT_MS = 15_000;

/**
 * Applies one `pull_request` delivery (FR-15). Everything, including the idempotency record,
 * commits or rolls back together: a failed delivery leaves no trace, so a redelivery is
 * processed in full, and a delivery that did commit is a no-op the second time (NFR-03).
 */
export async function processPullRequestEvent(deliveryId: string, event: PullRequestEvent): Promise<WebhookOutcome> {
  const plan = planPullRequestEvent(event);
  if (!plan) return { result: "ignored", reason: `action "${event.action}"` };

  const pullRequest: PullRequestRef = {
    repo: event.repository.full_name,
    number: event.pull_request.number,
    url: event.pull_request.html_url,
  };

  return db.$transaction(
    async (tx): Promise<WebhookOutcome> => {
      // A concurrent copy of the same delivery blocks here until this one commits, then no-ops.
      const inserted = await tx.$executeRaw`
        INSERT INTO webhook_deliveries (delivery_id, event) VALUES (${deliveryId}, 'pull_request')
        ON CONFLICT (delivery_id) DO NOTHING`;
      if (inserted === 0) return { result: "duplicate" };

      // Issues are locked before any link row: an issue delete locks the issue and then its links,
      // so taking links first here could deadlock against it.
      const issues = await lockIssues(tx, plan.targets);

      // Every existing link to this PR follows its state, including issues it no longer mentions.
      await tx.pullRequestLink.updateMany({
        where: { repo: pullRequest.repo, number: pullRequest.number, state: { not: plan.state } },
        data: { state: plan.state, url: pullRequest.url },
      });

      const outcomes: IssueOutcome[] = [];
      for (const issue of issues) {
        outcomes.push(await applyToIssue(tx, issue, pullRequest, plan.state, plan.moveTo));
      }

      const found = new Set(issues.map((issue) => issue.identifier));
      return {
        result: "processed",
        state: plan.state,
        issues: outcomes,
        unknown: plan.targets.filter((identifier) => !found.has(identifier)),
      };
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );
}

/**
 * Locks the referenced issues, in id order so two deliveries touching the same issues can't
 * deadlock. Holding the lock also makes the link lookup-then-create below race-free.
 */
async function lockIssues(tx: Prisma.TransactionClient, identifiers: string[]): Promise<LockedIssue[]> {
  if (identifiers.length === 0) return [];
  return tx.$queryRaw<LockedIssue[]>`
    SELECT id, identifier, status::text AS status FROM issues
    WHERE identifier = ANY(${identifiers}::text[])
    ORDER BY id
    FOR UPDATE`;
}

async function applyToIssue(
  tx: Prisma.TransactionClient,
  issue: LockedIssue,
  pullRequest: PullRequestRef,
  state: PullRequestState,
  moveTo: IssueStatus | null,
): Promise<IssueOutcome> {
  const existing = await tx.pullRequestLink.findUnique({
    where: { issueId_repo_number: { issueId: issue.id, repo: pullRequest.repo, number: pullRequest.number } },
    select: { id: true },
  });
  const link =
    existing ??
    (await tx.pullRequestLink.create({
      data: { issueId: issue.id, ...pullRequest, state },
      select: { id: true },
    }));
  if (!existing) await recordPullRequestLinked(tx, issue.id, { id: link.id, ...pullRequest });

  let status: IssueOutcome["status"] = null;
  if (moveTo && shouldMove(issue.status, moveTo)) {
    // Through the issue service, so completedAt and the activity row follow the usual rules.
    await applyIssuePatch(tx, null, issue.id, { status: moveTo }, { pullRequestId: link.id });
    status = { from: issue.status, to: moveTo };
  }

  return { identifier: issue.identifier, linked: !existing, status };
}
