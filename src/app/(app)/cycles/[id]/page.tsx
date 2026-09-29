import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CycleDetailView } from "@/features/cycles/components/cycle-detail-view";
import { todayUtc } from "@/features/cycles/domain";
import { cycleIdSchema } from "@/features/cycles/schemas";
import { getCycle } from "@/features/cycles/service";
import { IDENTIFIER_PATTERN } from "@/features/issues/domain";
import { getIssueDetail } from "@/features/issues/service";
import { requireUser } from "@/lib/auth";

export async function generateMetadata({ params }: PageProps<"/cycles/[id]">): Promise<Metadata> {
  // Metadata renders alongside the page, so it checks the session too: no cycle names for visitors.
  await requireUser();
  const parsedId = cycleIdSchema.safeParse((await params).id);
  // `getCycle` is cached per request, so the page's own call reuses this lookup.
  const cycle = parsedId.success ? await getCycle(parsedId.data) : null;
  return { title: cycle?.name ?? "Cycle" };
}

export default async function CyclePage({ params, searchParams }: PageProps<"/cycles/[id]">) {
  await requireUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const parsedId = cycleIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  // ?issue=ENG-12 opens the detail panel; anything that is not an identifier is ignored.
  const issueParam = typeof query.issue === "string" ? query.issue.trim().toUpperCase() : "";
  const openIdentifier = IDENTIFIER_PATTERN.test(issueParam) ? issueParam : null;

  const [cycle, detail] = await Promise.all([
    getCycle(parsedId.data),
    openIdentifier ? getIssueDetail(openIdentifier) : null,
  ]);
  if (!cycle) notFound();

  return <CycleDetailView cycle={cycle} today={todayUtc()} openIdentifier={openIdentifier} detail={detail} />;
}
