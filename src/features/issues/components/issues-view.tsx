"use client";

import { usePathname, useRouter } from "next/navigation";
import { startTransition, useCallback, useOptimistic, useTransition } from "react";

import { buildIssuesQuery, EMPTY_FILTERS, type IssueFilters } from "../filters";
import type { IssueDetail, IssueListItem } from "../types";
import { IssueDetailSheet } from "./issue-detail-sheet";
import { IssueList } from "./issue-list";
import { IssueMutationsProvider } from "./issue-mutations";
import { IssuesToolbar } from "./issues-toolbar";

/**
 * Client root of /issues. The URL is the source of truth for filters and the open issue;
 * both are also held optimistically so the UI responds before the server re-renders.
 */
export function IssuesView({
  issues,
  filters,
  openIdentifier,
  detail,
}: {
  issues: IssueListItem[];
  filters: IssueFilters;
  /** The `issue` param the server rendered with. */
  openIdentifier: string | null;
  detail: IssueDetail | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [optimisticFilters, setOptimisticFilters] = useOptimistic(filters);
  const [optimisticOpen, setOptimisticOpen] = useOptimistic(openIdentifier);
  const [isFiltering, startFiltering] = useTransition();

  const href = useCallback(
    (nextFilters: IssueFilters, open: string | null) =>
      `${pathname}${buildIssuesQuery(nextFilters, open ? { issue: open } : {})}`,
    [pathname],
  );

  const setFilters = useCallback(
    (next: IssueFilters) => {
      startFiltering(() => {
        setOptimisticFilters(next);
        router.replace(href(next, optimisticOpen), { scroll: false });
      });
    },
    [href, optimisticOpen, router, setOptimisticFilters],
  );

  const openIssue = useCallback(
    (identifier: string | null) => {
      startTransition(() => {
        setOptimisticOpen(identifier);
        router.push(href(optimisticFilters, identifier), { scroll: false });
      });
    },
    [href, optimisticFilters, router, setOptimisticOpen],
  );

  return (
    <IssueMutationsProvider>
      <IssuesToolbar filters={optimisticFilters} onFiltersChange={setFilters} total={issues.length} />
      <IssueList
        issues={issues}
        filters={optimisticFilters}
        isFiltering={isFiltering}
        issueHref={(identifier) => href(optimisticFilters, identifier)}
        onOpenIssue={openIssue}
        onClearFilters={() => setFilters(EMPTY_FILTERS)}
      />
      <IssueDetailSheet
        openIdentifier={optimisticOpen}
        loadedIdentifier={openIdentifier}
        detail={detail}
        onClose={() => openIssue(null)}
      />
    </IssueMutationsProvider>
  );
}
