"use client";

import { CalendarIcon, ChevronRightIcon, IterationCwIcon, TagIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useModKey } from "@/hooks/use-mod-key";
import { safeAction } from "@/lib/safe-action";

import { createIssueAction } from "../actions";
import { PRIORITY_LABELS, STATUS_LABELS, TEAM_KEY, type IssuePriority, type IssueStatus } from "../domain";
import type { CycleOption, LabelOption, UserOption } from "../types";
import { PriorityIcon, StatusIcon } from "./issue-icons";
import {
  AssigneePicker,
  CyclePicker,
  DueDatePicker,
  EstimateIcon,
  EstimatePicker,
  formatDueDate,
  formatEstimate,
  LabelDot,
  LabelsPicker,
  PriorityPicker,
  PropertyChip,
  StatusPicker,
} from "./pickers";

type Draft = {
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee: UserOption | null;
  labels: LabelOption[];
  estimate: number | null;
  cycle: Pick<CycleOption, "id" | "name"> | null;
  dueDate: string | null;
};

export function CreateIssueDialog({
  open,
  onOpenChange,
  defaultStatus = "BACKLOG",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStatus?: IssueStatus;
}) {
  const router = useRouter();
  const modKey = useModKey();
  const [isPending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft>({
    title: "",
    description: "",
    status: defaultStatus,
    priority: "NO_PRIORITY",
    assignee: null,
    labels: [],
    estimate: null,
    cycle: null,
    dueDate: null,
  });
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const canSubmit = draft.title.trim().length > 0 && !isPending;

  function submit() {
    if (!canSubmit) return;
    startTransition(async () => {
      const input = {
        title: draft.title,
        description: draft.description,
        status: draft.status,
        priority: draft.priority,
        assigneeId: draft.assignee?.id ?? null,
        labelIds: draft.labels.map((label) => label.id),
        estimate: draft.estimate,
        cycleId: draft.cycle?.id ?? null,
        dueDate: draft.dueDate,
      };
      const result = await safeAction(() => createIssueAction(input));
      if (!result.ok) {
        toast.error("Couldn't create the issue", { description: result.error });
        return;
      }
      const { identifier } = result.data;
      onOpenChange(false);
      toast.success(`${identifier} created`, {
        description: draft.title.trim(),
        action: { label: "Open", onClick: () => router.push(`/issues?issue=${identifier}`, { scroll: false }) },
      });
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent
        showCloseButton={false}
        className="top-[18%] translate-y-0 gap-0 p-0 sm:max-w-160"
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
          }
        }}
      >
        <div className="flex items-center gap-1.5 px-4 pt-3.5 text-[12px] text-muted-foreground">
          <span className="rounded border border-border/80 px-1.5 py-px font-mono text-[10px]">{TEAM_KEY}</span>
          <ChevronRightIcon className="size-3" aria-hidden="true" />
          <DialogTitle className="text-[12px] font-normal text-foreground">New issue</DialogTitle>
        </div>
        <DialogDescription className="sr-only">
          Give the issue a title, an optional markdown description and its properties.
        </DialogDescription>

        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="flex flex-col gap-1 px-4 pt-3">
            <label htmlFor="new-issue-title" className="sr-only">
              Title
            </label>
            <input
              id="new-issue-title"
              autoFocus
              required
              maxLength={255}
              value={draft.title}
              onChange={(event) => set("title", event.target.value)}
              placeholder="Issue title"
              className="w-full bg-transparent text-[17px] font-medium tracking-tight outline-none placeholder:text-muted-foreground/60"
            />
            <label htmlFor="new-issue-description" className="sr-only">
              Description
            </label>
            <textarea
              id="new-issue-description"
              value={draft.description}
              onChange={(event) => set("description", event.target.value)}
              placeholder="Add description… (markdown supported)"
              rows={5}
              className="min-h-24 w-full resize-none bg-transparent py-1 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground/60 field-sizing-content max-h-[40vh]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-4 pt-2 pb-3.5">
            <StatusPicker value={draft.status} onChange={(value) => set("status", value)}>
              <PropertyChip aria-label={`Status: ${STATUS_LABELS[draft.status]}`}>
                <StatusIcon status={draft.status} title="" />
                {STATUS_LABELS[draft.status]}
              </PropertyChip>
            </StatusPicker>
            <PriorityPicker value={draft.priority} onChange={(value) => set("priority", value)}>
              <PropertyChip aria-label={`Priority: ${PRIORITY_LABELS[draft.priority]}`}>
                <PriorityIcon priority={draft.priority} title="" className="size-3.5" />
                {draft.priority === "NO_PRIORITY" ? "Priority" : PRIORITY_LABELS[draft.priority]}
              </PropertyChip>
            </PriorityPicker>
            <AssigneePicker value={draft.assignee} onChange={(value) => set("assignee", value)}>
              <PropertyChip aria-label={`Assignee: ${draft.assignee?.name ?? "none"}`}>
                <UserAvatar user={draft.assignee} className="size-4" />
                {draft.assignee?.name ?? "Assignee"}
              </PropertyChip>
            </AssigneePicker>
            <LabelsPicker value={draft.labels} onChange={(value) => set("labels", value)}>
              <PropertyChip aria-label="Labels">
                {draft.labels.length === 0 ? (
                  <>
                    <TagIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    Labels
                  </>
                ) : (
                  <>
                    <span className="flex -space-x-0.5">
                      {draft.labels.map((label) => (
                        <LabelDot key={label.id} color={label.color} className="ring-2 ring-background" />
                      ))}
                    </span>
                    {draft.labels.length === 1 ? draft.labels[0].name : `${draft.labels.length} labels`}
                  </>
                )}
              </PropertyChip>
            </LabelsPicker>
            <EstimatePicker value={draft.estimate} onChange={(value) => set("estimate", value)}>
              <PropertyChip aria-label="Estimate">
                <EstimateIcon />
                {draft.estimate === null ? "Estimate" : formatEstimate(draft.estimate)}
              </PropertyChip>
            </EstimatePicker>
            <CyclePicker value={draft.cycle} onChange={(value) => set("cycle", value)}>
              <PropertyChip aria-label="Cycle">
                <IterationCwIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {draft.cycle?.name ?? "Cycle"}
              </PropertyChip>
            </CyclePicker>
            <DueDatePicker value={draft.dueDate} onChange={(value) => set("dueDate", value)}>
              <PropertyChip aria-label="Due date">
                <CalendarIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {draft.dueDate ? formatDueDate(draft.dueDate) : "Due date"}
              </PropertyChip>
            </DueDatePicker>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border/70 px-4 py-2.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-[13px]"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" className="h-8 gap-2 text-[13px]" disabled={!canSubmit}>
              {isPending ? "Creating…" : "Create issue"}
              <Kbd className="h-4 bg-primary-foreground/15 px-1 font-mono text-[10px] text-primary-foreground">
                {modKey} ↵
              </Kbd>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
