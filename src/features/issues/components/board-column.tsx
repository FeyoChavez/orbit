"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";

import { cn } from "@/lib/utils";

import { STATUS_LABELS, type IssueStatus } from "../domain";
import type { IssueListItem } from "../types";
import { BoardCard } from "./board-card";
import { StatusIcon } from "./issue-icons";

export function BoardColumn({
  status,
  issues,
  onOpenIssue,
}: {
  status: IssueStatus;
  issues: IssueListItem[];
  onOpenIssue: (identifier: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { status } });

  return (
    <section
      aria-label={`${STATUS_LABELS[status]}, ${issues.length} issues`}
      data-status={status}
      className="flex min-h-0 w-[85vw] shrink-0 snap-start flex-col sm:w-72"
    >
      <div className="flex h-8 shrink-0 items-center gap-2 px-1">
        <StatusIcon status={status} title="" />
        <h2 className="text-[13px] font-medium">{STATUS_LABELS[status]}</h2>
        <span className="text-[13px] text-muted-foreground tabular-nums">{issues.length}</span>
      </div>

      <SortableContext items={issues.map((issue) => issue.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            "flex min-h-16 flex-1 flex-col gap-2 overflow-y-auto rounded-lg p-1 transition-colors duration-150 max-sm:scrollbar-none",
            isOver && "bg-muted/50",
          )}
        >
          {issues.map((issue) => (
            <BoardCard key={issue.id} issue={issue} onOpen={onOpenIssue} />
          ))}
          {issues.length === 0 ? (
            <div className="flex items-center justify-center rounded-lg border border-dashed border-border/60 py-6 text-[12px] text-muted-foreground">
              No issues
            </div>
          ) : null}
        </div>
      </SortableContext>
    </section>
  );
}
