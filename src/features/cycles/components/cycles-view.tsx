"use client";

import { IterationCwIcon, PlusIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

import { formatCycleRange, sortCyclesByRelevance, type CyclePhase } from "../domain";
import type { CycleSummary } from "../types";
import { useCreateCycle } from "./create-cycle-dialog";
import { CyclePhaseBadge, CycleProgressBar, formatPoints } from "./cycle-meta";

const SECTIONS: { phase: CyclePhase; title: string }[] = [
  { phase: "current", title: "Current" },
  { phase: "upcoming", title: "Upcoming" },
  { phase: "past", title: "Past" },
];

function NewCycleButton() {
  const { canCreateCycle, openCreateCycle } = useCreateCycle();
  if (!canCreateCycle) return null;
  return (
    <Button size="sm" className="h-7 gap-1.5 text-[12px]" onClick={openCreateCycle}>
      <PlusIcon className="size-3.5" aria-hidden="true" />
      New cycle
    </Button>
  );
}

function CycleRow({ cycle, today }: { cycle: CycleSummary; today: string }) {
  const { progress } = cycle;
  return (
    <li>
      <Link
        href={`/cycles/${cycle.id}`}
        className="group/cycle flex flex-col gap-3 rounded-lg border border-border/70 bg-card px-4 py-3.5 transition-colors duration-150 hover:border-border hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:flex-row lg:items-center lg:gap-6"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border/80 bg-background text-muted-foreground">
            <IterationCwIcon className="size-4" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[13px] font-medium">{cycle.name}</span>
              <CyclePhaseBadge cycle={cycle} today={today} />
            </div>
            <span className="text-[12px] text-muted-foreground">
              {formatCycleRange(cycle, today)} · {progress.issueCount} {progress.issueCount === 1 ? "issue" : "issues"}
            </span>
          </div>
        </div>
        <div className="flex w-full shrink-0 items-center gap-3 lg:w-64">
          <CycleProgressBar percent={progress.percent} label={`${cycle.name} progress`} />
          <span className="w-24 shrink-0 text-right text-[12px] text-muted-foreground tabular-nums">
            <span className="text-foreground">{progress.completed}</span> / {formatPoints(progress.scope)}
          </span>
          <span className="w-9 shrink-0 text-right text-[12px] font-medium tabular-nums">{progress.percent}%</span>
        </div>
      </Link>
    </li>
  );
}

export function CyclesView({ cycles, today }: { cycles: CycleSummary[]; today: string }) {
  const { canCreateCycle, openCreateCycle } = useCreateCycle();

  if (cycles.length === 0) {
    return (
      <EmptyState
        icon={IterationCwIcon}
        title="No cycles yet"
        description={
          canCreateCycle
            ? "Cycles are time-boxed iterations. Create one, add issues to it and follow its progress."
            : "Cycles are time-boxed iterations. An admin can create the first one."
        }
        action={
          canCreateCycle ? (
            <Button size="sm" className="h-8 gap-1.5 text-[13px]" onClick={openCreateCycle}>
              <PlusIcon className="size-3.5" aria-hidden="true" />
              New cycle
            </Button>
          ) : null
        }
      />
    );
  }

  const sorted = sortCyclesByRelevance(cycles, today);
  const sections = SECTIONS.map((section) => ({
    ...section,
    cycles: sorted.filter((cycle) => cycle.phase === section.phase),
  })).filter((section) => section.cycles.length > 0);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-5 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          {cycles.length} {cycles.length === 1 ? "cycle" : "cycles"}
        </p>
        <NewCycleButton />
      </div>
      {sections.map((section) => (
        <section key={section.phase} aria-labelledby={`cycles-${section.phase}`} className="flex flex-col gap-2">
          <h2 id={`cycles-${section.phase}`} className="px-1 text-[12px] font-medium text-muted-foreground">
            {section.title}
          </h2>
          <ul className="flex flex-col gap-2">
            {section.cycles.map((cycle) => (
              <CycleRow key={cycle.id} cycle={cycle} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
