"use client";

import { CalendarIcon, ChevronRightIcon, ListTodoIcon, PlusIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { LIST_GROUP_ORDER, PRIORITY_LABELS, STATUS_LABELS, type IssueStatus } from "../domain";
import { hasActiveFilters, type IssueFilters } from "../filters";
import type { IssueListItem } from "../types";
import { PriorityIcon, StatusIcon } from "./issue-icons";
import { useIssueMutations } from "./issue-mutations";
import { useIssueWorkspace } from "./issue-workspace";
import { AssigneePicker, formatDueDate, LabelDot, PriorityPicker, StatusPicker } from "./pickers";

const MAX_ROW_LABELS = 2;

/** Small square hit area for the icon pickers in a row. Sits above the row's full-size link. */
const rowIconButton =
  "relative z-10 flex size-6 shrink-0 items-center justify-center rounded transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none";

function IssueRow({
  issue,
  href,
  onOpen,
}: {
  issue: IssueListItem;
  href: string;
  onOpen: (identifier: string) => void;
}) {
  const { updateIssue } = useIssueMutations();
  const extraLabels = issue.labels.length - MAX_ROW_LABELS;

  return (
    <li className="group/row relative flex h-10 items-center gap-1.5 border-b border-border/50 pr-4 pl-3 transition-colors duration-150 hover:bg-muted/40 has-[>a:focus-visible]:bg-muted/50">
      <PriorityPicker value={issue.priority} onChange={(priority) => updateIssue(issue.id, { priority })}>
        <button type="button" className={rowIconButton} aria-label={`Priority: ${PRIORITY_LABELS[issue.priority]}. Change priority`}>
          <PriorityIcon priority={issue.priority} title="" />
        </button>
      </PriorityPicker>

      <span className="w-16 shrink-0 font-mono text-[12px] text-muted-foreground tabular-nums">{issue.identifier}</span>

      <StatusPicker value={issue.status} onChange={(status) => updateIssue(issue.id, { status })}>
        <button type="button" className={rowIconButton} aria-label={`Status: ${STATUS_LABELS[issue.status]}. Change status`}>
          <StatusIcon status={issue.status} title="" />
        </button>
      </StatusPicker>

      {/* The title link stretches over the whole row, so any click on the row opens the issue. */}
      <Link
        href={href}
        scroll={false}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
          event.preventDefault();
          onOpen(issue.identifier);
        }}
        className="ml-1 min-w-0 flex-1 truncate text-[13px] text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
      >
        {issue.title}
      </Link>

      {/* Labels need room: below 1024 px (sidebar open at 768) they'd squeeze the title to a few letters. */}
      <div className="ml-2 hidden shrink-0 items-center gap-1 lg:flex">
        {issue.labels.slice(0, MAX_ROW_LABELS).map((label) => (
          <span
            key={label.id}
            className="flex h-5 items-center gap-1.5 rounded-full border border-border/80 px-2 text-[11px] text-muted-foreground"
          >
            <LabelDot color={label.color} />
            {label.name}
          </span>
        ))}
        {extraLabels > 0 ? (
          <span className="flex h-5 items-center rounded-full border border-border/80 px-1.5 text-[11px] text-muted-foreground">
            +{extraLabels}
          </span>
        ) : null}
      </div>

      {issue.dueDate ? (
        <span className="ml-1 hidden shrink-0 items-center gap-1 text-[12px] text-muted-foreground sm:flex">
          <CalendarIcon className="size-3" aria-hidden="true" />
          <span className="sr-only">Due</span>
          {formatDueDate(issue.dueDate)}
        </span>
      ) : null}

      <AssigneePicker value={issue.assignee} onChange={(assignee) => updateIssue(issue.id, { assignee })} align="end">
        <button
          type="button"
          className={cn(rowIconButton, "ml-1 rounded-full")}
          aria-label={issue.assignee ? `Assigned to ${issue.assignee.name}. Change assignee` : "Unassigned. Assign"}
        >
          <UserAvatar user={issue.assignee} />
        </button>
      </AssigneePicker>
    </li>
  );
}

function GroupHeader({
  status,
  count,
  collapsed,
  onToggle,
}: {
  status: IssueStatus;
  count: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { openCreateIssue } = useIssueWorkspace();
  return (
    <div className="group/header flex h-9 items-center gap-1 border-b border-border/60 bg-muted/35 pr-3 pl-2 dark:bg-muted/25">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        className="flex h-7 items-center gap-2 rounded px-1.5 text-[13px] font-medium transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
      >
        <ChevronRightIcon
          className={cn("size-3 text-muted-foreground transition-transform duration-150", !collapsed && "rotate-90")}
          aria-hidden="true"
        />
        <StatusIcon status={status} title="" />
        {STATUS_LABELS[status]}
        <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
      </button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="ml-auto text-muted-foreground opacity-0 transition-opacity duration-150 group-hover/header:opacity-100 focus-visible:opacity-100 hover:text-foreground"
            aria-label={`New issue in ${STATUS_LABELS[status]}`}
            onClick={() => openCreateIssue({ status })}
          >
            <PlusIcon />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="left">New issue in {STATUS_LABELS[status]}</TooltipContent>
      </Tooltip>
    </div>
  );
}

export function IssueList({
  issues,
  filters,
  isFiltering,
  issueHref,
  onOpenIssue,
  onClearFilters,
}: {
  issues: IssueListItem[];
  filters: IssueFilters;
  isFiltering: boolean;
  issueHref: (identifier: string) => string;
  onOpenIssue: (identifier: string) => void;
  onClearFilters: () => void;
}) {
  const { applyPending } = useIssueMutations();
  const { openCreateIssue } = useIssueWorkspace();
  const [collapsed, setCollapsed] = useState<Set<IssueStatus>>(() => new Set());

  const visible = issues.map(applyPending);
  const groups = LIST_GROUP_ORDER.map((status) => ({
    status,
    issues: visible.filter((issue) => issue.status === status),
  })).filter((group) => group.issues.length > 0);

  if (groups.length === 0) {
    return hasActiveFilters(filters) ? (
      <EmptyState
        icon={SearchXIcon}
        title="No matching issues"
        description="Nothing matches these filters. Try a different search or clear the filters."
        action={
          <Button variant="outline" size="sm" className="h-8 text-[13px]" onClick={onClearFilters}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={ListTodoIcon}
        title="No issues yet"
        description="Create the first issue for your team. It will get an identifier like ENG-1 and a branch name to work on."
        action={
          <Button size="sm" className="h-8 gap-1.5 text-[13px]" onClick={() => openCreateIssue()}>
            <PlusIcon className="size-3.5" aria-hidden="true" />
            New issue
          </Button>
        }
      />
    );
  }

  return (
    // `isolate` contains the rows' z-10 icon buttons so they don't paint above the sticky
    // header/toolbar, which are siblings (not ancestors) sharing the same stacking context.
    <div
      className={cn("isolate flex flex-col transition-opacity duration-150", isFiltering && "opacity-60")}
      aria-busy={isFiltering}
    >
      {groups.map((group) => {
        const isCollapsed = collapsed.has(group.status);
        return (
          <section key={group.status} aria-label={`${STATUS_LABELS[group.status]}, ${group.issues.length} issues`}>
            <GroupHeader
              status={group.status}
              count={group.issues.length}
              collapsed={isCollapsed}
              onToggle={() =>
                setCollapsed((current) => {
                  const next = new Set(current);
                  if (next.has(group.status)) next.delete(group.status);
                  else next.add(group.status);
                  return next;
                })
              }
            />
            {isCollapsed ? null : (
              <ul>
                {group.issues.map((issue) => (
                  <IssueRow key={issue.id} issue={issue} href={issueHref(issue.identifier)} onOpen={onOpenIssue} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
