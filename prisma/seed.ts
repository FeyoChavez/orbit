// FR-18: resets the domain data and loads the seed plan (prisma/seed-data.ts).
// Run with `npx prisma db seed` (configured in prisma.config.ts).
//
// Destructive by design: every issue, cycle, label, comment, activity, PR link and webhook
// delivery is deleted first. Users, accounts and sessions are kept, so nobody is signed out and
// the E2E bot keeps working. Everything happens in one transaction: a failure changes nothing.
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { allocateIssueIdentifier, TEAM_KEY } from "@/features/issues/domain";
import { PrismaClient } from "@/generated/prisma/client";
import { pgConnectionConfig } from "@/lib/db-connection";
import { envSchema } from "@/lib/env-schema";

import { buildSeedPlan, LABELS, MEMBERS, REPO, type MemberKey } from "./seed-data";

// Not `@/lib/db` / `@/lib/env`: those are server-only and validate the whole app env (Auth.js,
// webhook secret…). The seed validates just the database URLs with the same Zod rules, and uses
// the direct (session) connection, which suits one long transaction better than the pooler.
const { DIRECT_URL } = envSchema.pick({ DATABASE_URL: true, DIRECT_URL: true }).parse(process.env);

const db = new PrismaClient({ adapter: new PrismaPg(pgConnectionConfig(DIRECT_URL)) });

async function main() {
  const plan = buildSeedPlan(new Date());

  const summary = await db.$transaction(
    async (tx) => {
      // ─── Reset ─────────────────────────────────────────
      // Children first; issue_labels cascade with issues.
      await tx.activity.deleteMany();
      await tx.comment.deleteMany();
      await tx.pullRequestLink.deleteMany();
      await tx.issue.deleteMany();
      await tx.label.deleteMany();
      await tx.cycle.deleteMany();
      await tx.webhookDelivery.deleteMany();

      const team = await tx.team.upsert({
        where: { key: TEAM_KEY },
        create: { key: TEAM_KEY, name: "Engineering", issueCounter: 0 },
        update: { issueCounter: 0 },
        select: { id: true },
      });

      // ─── Team members ──────────────────────────────────
      const userIds = {} as Record<MemberKey, string>;
      for (const [key, member] of Object.entries(MEMBERS) as [MemberKey, (typeof MEMBERS)[MemberKey]][]) {
        const profile = {
          name: `${member.firstName} ${member.lastName}`,
          firstName: member.firstName,
          lastName: member.lastName,
          email: `${member.githubLogin}@example.com`,
          role: member.role,
        };
        const user = await tx.user.upsert({
          where: { githubLogin: member.githubLogin },
          create: { githubLogin: member.githubLogin, ...profile },
          update: profile,
          select: { id: true },
        });
        userIds[key] = user.id;
      }
      const actorId = (key: MemberKey | null) => (key ? userIds[key] : null);

      // ─── Labels and cycles ─────────────────────────────
      await tx.label.createMany({
        data: Object.entries(LABELS).map(([name, color]) => ({ teamId: team.id, name, color })),
      });
      const labelIds = new Map(
        (await tx.label.findMany({ where: { teamId: team.id }, select: { id: true, name: true } })).map((label) => [
          label.name,
          label.id,
        ]),
      );

      const cycleIds = new Map<number, string>();
      for (const cycle of plan.cycles) {
        const row = await tx.cycle.create({
          data: {
            teamId: team.id,
            number: cycle.number,
            name: cycle.name,
            startsAt: new Date(`${cycle.startsAt}T00:00:00.000Z`),
            endsAt: new Date(`${cycle.endsAt}T00:00:00.000Z`),
          },
          select: { id: true },
        });
        cycleIds.set(cycle.number, row.id);
      }

      // ─── Issues ────────────────────────────────────────
      // Identifiers come from the team counter, exactly like the app (ADR-8), in plan order.
      const issueIds = new Map<number, string>();
      const pullRequestIds = new Map<number, string>();
      for (const issue of plan.issues) {
        const { number, identifier } = await allocateIssueIdentifier(tx);
        if (identifier !== issue.identifier) {
          throw new Error(`Expected ${issue.identifier}, the counter gave ${identifier}`);
        }
        const row = await tx.issue.create({
          data: {
            teamId: team.id,
            number,
            identifier,
            title: issue.title,
            description: issue.description,
            status: issue.status,
            priority: issue.priority,
            estimate: issue.estimate,
            sortOrder: issue.sortOrder,
            dueDate: issue.dueDate ? new Date(`${issue.dueDate}T00:00:00.000Z`) : null,
            completedAt: issue.completedAt,
            assigneeId: actorId(issue.assignee),
            creatorId: userIds[issue.creator],
            cycleId: issue.cycle ? cycleIds.get(issue.cycle)! : null,
            createdAt: issue.createdAt,
            updatedAt: issue.updatedAt,
            labels: { create: issue.labels.map((name) => ({ labelId: labelIds.get(name)!, createdAt: issue.createdAt })) },
          },
          select: { id: true },
        });
        issueIds.set(issue.n, row.id);

        if (issue.pullRequest) {
          const link = await tx.pullRequestLink.create({
            data: {
              issueId: row.id,
              repo: REPO,
              number: issue.pullRequest.number,
              url: issue.pullRequest.url,
              state: issue.pullRequest.state,
              createdAt: issue.pullRequest.createdAt,
              updatedAt: issue.updatedAt,
            },
            select: { id: true },
          });
          pullRequestIds.set(issue.n, link.id);
        }
      }

      // ─── History ───────────────────────────────────────
      await tx.activity.createMany({
        data: plan.activities.map((activity) => ({
          issueId: issueIds.get(activity.n)!,
          actorId: actorId(activity.actor),
          type: activity.type,
          field: activity.field,
          fromValue: activity.fromValue,
          toValue: activity.toValue,
          pullRequestId: activity.viaPullRequest ? pullRequestIds.get(activity.n)! : null,
          createdAt: activity.at,
        })),
      });
      await tx.comment.createMany({
        data: plan.comments.map((comment) => ({
          issueId: issueIds.get(comment.n)!,
          authorId: userIds[comment.author],
          body: comment.body,
          createdAt: comment.at,
          updatedAt: comment.at,
        })),
      });

      return {
        issues: plan.issues.length,
        cycles: plan.cycles.length,
        labels: labelIds.size,
        members: Object.keys(userIds).length,
        activities: plan.activities.length,
        comments: plan.comments.length,
      };
    },
    { timeout: 120_000, maxWait: 20_000 },
  );

  console.info(`Seeded ${new URL(DIRECT_URL).hostname} (today = ${plan.today} UTC):`, summary);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
