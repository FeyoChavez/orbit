import type { Metadata } from "next";

import { IssuesView } from "@/features/issues/components/issues-view";
import { IDENTIFIER_PATTERN } from "@/features/issues/domain";
import { parseIssueFilters } from "@/features/issues/filters";
import { getIssueDetail, listIssues } from "@/features/issues/service";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Issues" };

export default async function IssuesPage({ searchParams }: PageProps<"/issues">) {
  await requireUser();
  const params = await searchParams;
  const filters = parseIssueFilters(params);

  // ?issue=ENG-12 opens the detail panel; anything that is not an identifier is ignored.
  const issueParam = typeof params.issue === "string" ? params.issue.trim().toUpperCase() : "";
  const openIdentifier = IDENTIFIER_PATTERN.test(issueParam) ? issueParam : null;

  const [issues, detail] = await Promise.all([
    listIssues(filters),
    openIdentifier ? getIssueDetail(openIdentifier) : null,
  ]);

  return <IssuesView issues={issues} filters={filters} openIdentifier={openIdentifier} detail={detail} />;
}
