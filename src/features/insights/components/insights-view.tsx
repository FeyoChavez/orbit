import { ArrowRightIcon, ChartNoAxesColumnIcon, IterationCwIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { CyclePhaseBadge, CycleProgressBar, formatPoints } from "@/features/cycles/components/cycle-meta";
import { cn } from "@/lib/utils";

import { THROUGHPUT_WEEKS } from "../domain";
import type { Insights } from "../service";
import { StatusChart, ThroughputChart } from "./insights-charts";

function Card({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-4 rounded-lg border border-border/70 bg-card p-4", className)}>
      <header className="flex flex-col gap-0.5">
        <h2 className="text-[13px] font-medium">{title}</h2>
        {description ? <p className="text-[12px] text-muted-foreground">{description}</p> : null}
      </header>
      {children}
    </section>
  );
}

function StatTile({ label, value, hint }: { label: string; value: React.ReactNode; hint: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border/70 bg-card p-4">
      <span className="text-[12px] text-muted-foreground">{label}</span>
      <span className="text-[24px] leading-none font-semibold tracking-tight">{value}</span>
      <span className="text-[12px] text-muted-foreground">{hint}</span>
    </div>
  );
}

function CurrentCycleTile({
  cycle,
  today,
  canPlanCycle,
}: {
  cycle: Insights["currentCycle"];
  today: string;
  /** Only admins can create cycles; members get a plain link to the cycles page. */
  canPlanCycle: boolean;
}) {
  if (!cycle) {
    return (
      <div className="flex flex-col gap-1.5 rounded-lg border border-dashed border-border p-4">
        <span className="text-[12px] text-muted-foreground">Points completed · current cycle</span>
        <span className="flex items-center gap-2 text-[14px] font-medium">
          <IterationCwIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          No active cycle
        </span>
        <Link
          href="/cycles"
          className="mt-auto flex w-fit items-center gap-1 rounded text-[12px] text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {canPlanCycle ? "Plan a cycle" : "View cycles"}
          <ArrowRightIcon className="size-3" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const { progress } = cycle;
  return (
    <Link
      href={`/cycles/${cycle.id}`}
      className="group/tile flex flex-col gap-1.5 rounded-lg border border-border/70 bg-card p-4 transition-colors duration-150 hover:border-border hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span className="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span className="truncate">Points completed · {cycle.name}</span>
        <ArrowRightIcon
          className="size-3 shrink-0 opacity-0 transition-opacity duration-150 group-hover/tile:opacity-100"
          aria-hidden="true"
        />
      </span>
      <span className="text-[24px] leading-none font-semibold tracking-tight">
        {progress.completed}
        <span className="text-[14px] font-normal text-muted-foreground"> of {formatPoints(progress.scope)}</span>
      </span>
      <CycleProgressBar
        percent={progress.percent}
        label={`${cycle.name}: ${progress.percent}% of points completed`}
        className="mt-1"
      />
      <span className="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span className="font-medium text-foreground">{progress.percent}%</span>
        <CyclePhaseBadge cycle={cycle} today={today} />
      </span>
    </Link>
  );
}

export function InsightsView({
  insights,
  today,
  canPlanCycle,
}: {
  insights: Insights;
  today: string;
  canPlanCycle: boolean;
}) {
  const { byStatus, throughput, currentCycle } = insights;
  const total = byStatus.reduce((sum, row) => sum + row.count, 0);

  if (total === 0) {
    return (
      <EmptyState
        icon={ChartNoAxesColumnIcon}
        title="Not enough data yet"
        description="Insights will show issues by status, points completed in the current cycle and weekly throughput once there are issues."
      />
    );
  }

  const count = (status: (typeof byStatus)[number]["status"]) => byStatus.find((row) => row.status === status)?.count ?? 0;
  const open = total - count("DONE") - count("CANCELED");
  const completedInWindow = throughput.reduce((sum, week) => sum + week.count, 0);
  const thisWeek = throughput.at(-1)?.count ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-5 sm:px-6">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <CurrentCycleTile cycle={currentCycle} today={today} canPlanCycle={canPlanCycle} />
        <StatTile
          label={`Completed · last ${THROUGHPUT_WEEKS} weeks`}
          value={completedInWindow}
          hint={`${thisWeek} so far this week`}
        />
        <StatTile label="Open issues" value={open} hint={`${count("IN_PROGRESS")} in progress · ${count("IN_REVIEW")} in review`} />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card title="Issues by status" description={`All ${total} issues, in workflow order.`}>
          <StatusChart data={byStatus} />
        </Card>
        <Card
          title="Throughput"
          description="Issues completed per week (Mon–Sun, UTC). The lighter bar is the week in progress."
        >
          {completedInWindow === 0 ? (
            <p className="flex h-53 items-center justify-center rounded-md border border-dashed border-border text-[13px] text-muted-foreground">
              No issues completed in the last {THROUGHPUT_WEEKS} weeks.
            </p>
          ) : (
            <ThroughputChart data={throughput} />
          )}
        </Card>
      </div>
    </div>
  );
}
