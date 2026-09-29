"use client";

import { ChevronRightIcon, ListTodoIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useCallback, useOptimistic } from "react";

import { EmptyState } from "@/components/empty-state";
import { IssueDetailSheet } from "@/features/issues/components/issue-detail-sheet";
import { IssueList } from "@/features/issues/components/issue-list";
import { useIssueMutations } from "@/features/issues/components/issue-mutations";
import { EMPTY_FILTERS } from "@/features/issues/filters";
import type { IssueDetail } from "@/features/issues/types";

import { cycleProgress, formatCycleRange } from "../domain";
import type { CycleDetail } from "../types";
import { CyclePhaseBadge, CycleProgressBar, formatPoints } from "./cycle-meta";

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-3">
      <dt className="text-[12px] text-muted-foreground">{label}</dt>
      <dd className="text-[20px] font-semibold tracking-tight">{value}</dd>
      {hint ? <dd className="text-[11px] text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

/**
 * Client root of /cycles/[id]: scope, completed points and progress, then the cycle's issues.
 * `?issue=ENG-n` opens the detail panel here too, so the palette's issue actions work on this page.
 */
export function CycleDetailView({
  cycle,
  today,
  openIdentifier,
  detail,
}: {
  cycle: CycleDetail;
  today: string;
  openIdentifier: string | null;
  detail: IssueDetail | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { applyPending } = useIssueMutations();
  const [optimisticOpen, setOptimisticOpen] = useOptimistic(openIdentifier);

  const openIssue = useCallback(
    (identifier: string | null) => {
      startTransition(() => {
        setOptimisticOpen(identifier);
        router.push(identifier ? `${pathname}?issue=${identifier}` : pathname, { scroll: false });
      });
    },
    [pathname, router, setOptimisticOpen],
  );

  // Progress follows optimistic edits (a status change, a new estimate, moving an issue out of the
  // cycle) instantly, instead of waiting for the server to re-render.
  const issues = cycle.issues.map(applyPending).filter((issue) => issue.cycle?.id === cycle.id);
  const progress = cycleProgress(issues);

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-border/70 px-4 pt-4 pb-5 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <Link href="/cycles" className="rounded transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            Cycles
          </Link>
          <ChevronRightIcon className="size-3" aria-hidden="true" />
          <span className="text-foreground">{cycle.name}</span>
        </nav>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 className="text-[19px] font-semibold tracking-tight">{cycle.name}</h2>
          <CyclePhaseBadge cycle={cycle} today={today} />
          <span className="text-[13px] text-muted-foreground">{formatCycleRange(cycle, today)}</span>
        </div>

        <div className="mt-4 overflow-hidden rounded-lg border border-border/70 bg-card">
          <dl className="grid grid-cols-2 divide-border/70 sm:grid-cols-4 sm:divide-x [&>div:nth-child(-n+2)]:border-b [&>div:nth-child(-n+2)]:border-border/70 sm:[&>div:nth-child(-n+2)]:border-b-0">
            <Stat
              label="Scope"
              value={formatPoints(progress.scope)}
              hint={
                progress.unestimatedCount > 0
                  ? `${progress.unestimatedCount} unestimated ${progress.unestimatedCount === 1 ? "issue" : "issues"} count as 0`
                  : "Canceled issues excluded"
              }
            />
            <Stat label="Completed" value={formatPoints(progress.completed)} />
            <Stat
              label="Issues done"
              value={
                <>
                  {progress.completedCount}
                  <span className="text-[14px] font-normal text-muted-foreground"> / {progress.issueCount}</span>
                </>
              }
            />
            <Stat label="Progress" value={`${progress.percent}%`} />
          </dl>
          <div className="border-t border-border/70 px-4 py-3">
            <CycleProgressBar percent={progress.percent} label={`${cycle.name}: ${progress.percent}% of points completed`} />
          </div>
        </div>
      </div>

      {issues.length === 0 ? (
        <EmptyState
          icon={ListTodoIcon}
          title="No issues in this cycle"
          description="Add issues from their detail panel, or open one and use the command palette's “Move to cycle”."
        />
      ) : (
        <IssueList
          issues={issues}
          filters={EMPTY_FILTERS}
          isFiltering={false}
          issueHref={(identifier) => `${pathname}?issue=${identifier}`}
          onOpenIssue={openIssue}
          onClearFilters={() => {}}
        />
      )}

      <IssueDetailSheet
        openIdentifier={optimisticOpen}
        loadedIdentifier={openIdentifier}
        detail={detail}
        onClose={() => openIssue(null)}
      />
    </div>
  );
}
