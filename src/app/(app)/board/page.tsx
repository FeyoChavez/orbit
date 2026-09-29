import { SquareKanbanIcon } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { BoardView } from "@/features/issues/components/board-view";
import { IDENTIFIER_PATTERN } from "@/features/issues/domain";
import { EMPTY_FILTERS } from "@/features/issues/filters";
import { getIssueDetail, listIssues } from "@/features/issues/service";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Board" };

export default async function BoardPage({ searchParams }: PageProps<"/board">) {
  await requireUser();
  const params = await searchParams;

  // ?issue=ENG-12 opens the detail panel; anything that is not an identifier is ignored.
  const issueParam = typeof params.issue === "string" ? params.issue.trim().toUpperCase() : "";
  const openIdentifier = IDENTIFIER_PATTERN.test(issueParam) ? issueParam : null;

  const [issues, detail] = await Promise.all([
    listIssues(EMPTY_FILTERS),
    openIdentifier ? getIssueDetail(openIdentifier) : null,
  ]);

  if (issues.length === 0) {
    return (
      <EmptyState
        icon={SquareKanbanIcon}
        title="The board is empty"
        description="Once there are issues, they'll show up here as cards in a column for each status."
      />
    );
  }

  return <BoardView issues={issues} openIdentifier={openIdentifier} detail={detail} />;
}
