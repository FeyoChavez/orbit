"use client";

import { format, parseISO } from "date-fns";
import {
  CalendarIcon,
  ChevronRightIcon,
  CopyIcon,
  GitBranchIcon,
  IterationCwIcon,
  LinkIcon,
  MoreHorizontalIcon,
  TagIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Markdown } from "@/components/markdown";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { LinkedPullRequests } from "@/features/github/components/linked-pull-requests";
import { useModKey } from "@/hooks/use-mod-key";
import { safeAction } from "@/lib/safe-action";

import { deleteIssueAction } from "../actions";
import { branchName, PRIORITY_LABELS, STATUS_LABELS, TEAM_KEY } from "../domain";
import type { IssueDetail } from "../types";
import { PriorityIcon, StatusIcon } from "./issue-icons";
import { useIssueMutations } from "./issue-mutations";
import { IssueTimeline } from "./issue-timeline";
import { useIssueWorkspace } from "./issue-workspace";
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
  PropertyButton,
  StatusPicker,
} from "./pickers";

async function copyToClipboard(text: string, success: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(success, { description: text });
  } catch {
    toast.error("Couldn't copy to the clipboard");
  }
}

// ─── Title ───────────────────────────────────────────────

function TitleEditor({ value, onSave }: { value: string; onSave: (title: string) => void }) {
  const [draft, setDraft] = useState(value);

  function commit() {
    const title = draft.trim();
    if (!title) return setDraft(value);
    if (title !== value) onSave(title);
  }

  return (
    <textarea
      aria-label="Issue title"
      value={draft}
      maxLength={255}
      rows={1}
      onChange={(event) => setDraft(event.target.value.replace(/\n/g, " "))}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          setDraft(value);
          requestAnimationFrame(() => (event.target as HTMLTextAreaElement).blur());
        }
      }}
      className="-mx-2 w-[calc(100%+1rem)] resize-none rounded-md bg-transparent px-2 py-1 text-[19px] leading-snug font-semibold tracking-tight transition-colors duration-150 outline-none field-sizing-content hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/40"
    />
  );
}

// ─── Description ─────────────────────────────────────────

function DescriptionEditor({ value, onSave }: { value: string | null; onSave: (description: string | null) => void }) {
  const modKey = useModKey();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");

  function save() {
    const next = draft.trim() === "" ? null : draft;
    if ((next ?? "") !== (value ?? "")) onSave(next);
    setEditing(false);
  }

  function cancel() {
    setDraft(value ?? "");
    setEditing(false);
  }

  if (!editing) {
    return value ? (
      <div className="group/description relative -mx-2 rounded-md px-2 py-1.5 transition-colors duration-150 hover:bg-muted/30">
        <Markdown>{value}</Markdown>
        <Button
          variant="outline"
          size="xs"
          className="absolute top-1.5 right-1.5 h-6 bg-background px-2 text-[11px] opacity-0 shadow-none transition-opacity duration-150 group-hover/description:opacity-100 focus-visible:opacity-100"
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
        >
          Edit
        </Button>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="-mx-2 w-[calc(100%+1rem)] rounded-md px-2 py-1.5 text-left text-[13px] text-muted-foreground/80 transition-colors duration-150 hover:bg-muted/40 hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        Add a description…
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <textarea
        aria-label="Description (markdown)"
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            save();
          } else if (event.key === "Escape") {
            cancel();
          }
        }}
        placeholder="Write in markdown: **bold**, `code`, - [ ] tasks…"
        className="min-h-32 w-full resize-y rounded-md border border-border/80 bg-muted/20 px-3 py-2 font-mono text-[12.5px] leading-relaxed outline-none field-sizing-content max-h-[55vh] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
      />
      <div className="flex items-center justify-end gap-2">
        <span className="mr-auto text-[11px] text-muted-foreground">Markdown supported</span>
        <Button variant="ghost" size="sm" className="h-7 text-[12px]" onClick={cancel}>
          Cancel
        </Button>
        <Button size="sm" className="h-7 text-[12px]" onClick={save}>
          Save
          <span className="text-[10px] text-primary-foreground/70">{modKey} ↵</span>
        </Button>
      </div>
    </div>
  );
}

// ─── Properties ──────────────────────────────────────────

function PropertyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[76px_1fr] items-center gap-1">
      <span className="px-1 text-[12px] text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function IssueProperties({ issue }: { issue: IssueDetail }) {
  const { updateIssue } = useIssueMutations();
  const update = (fields: Parameters<typeof updateIssue>[1]) => updateIssue(issue.id, fields);
  const branch = branchName(issue.identifier, issue.title);

  return (
    <div className="flex flex-col gap-0.5">
      <PropertyRow label="Status">
        <StatusPicker value={issue.status} onChange={(status) => update({ status })}>
          <PropertyButton aria-label={`Status: ${STATUS_LABELS[issue.status]}. Change status`}>
            <StatusIcon status={issue.status} title="" />
            {STATUS_LABELS[issue.status]}
          </PropertyButton>
        </StatusPicker>
      </PropertyRow>
      <PropertyRow label="Priority">
        <PriorityPicker value={issue.priority} onChange={(priority) => update({ priority })}>
          <PropertyButton aria-label={`Priority: ${PRIORITY_LABELS[issue.priority]}. Change priority`}>
            <PriorityIcon priority={issue.priority} title="" className="size-3.5" />
            <span className={issue.priority === "NO_PRIORITY" ? "text-muted-foreground" : undefined}>
              {PRIORITY_LABELS[issue.priority]}
            </span>
          </PropertyButton>
        </PriorityPicker>
      </PropertyRow>
      <PropertyRow label="Assignee">
        <AssigneePicker value={issue.assignee} onChange={(assignee) => update({ assignee })}>
          <PropertyButton aria-label={`Assignee: ${issue.assignee?.name ?? "none"}. Change assignee`}>
            <UserAvatar user={issue.assignee} className="size-4" />
            <span className={issue.assignee ? "truncate" : "text-muted-foreground"}>
              {issue.assignee?.name ?? "Unassigned"}
            </span>
          </PropertyButton>
        </AssigneePicker>
      </PropertyRow>
      <PropertyRow label="Labels">
        <LabelsPicker value={issue.labels} onChange={(labels) => update({ labels })}>
          <PropertyButton aria-label="Labels. Change labels" className="h-auto min-h-8 flex-wrap py-1">
            {issue.labels.length === 0 ? (
              <>
                <TagIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">Add labels</span>
              </>
            ) : (
              issue.labels.map((label) => (
                <span
                  key={label.id}
                  className="flex h-5 items-center gap-1.5 rounded-full border border-border/80 px-2 text-[11px]"
                >
                  <LabelDot color={label.color} />
                  {label.name}
                </span>
              ))
            )}
          </PropertyButton>
        </LabelsPicker>
      </PropertyRow>
      <PropertyRow label="Estimate">
        <EstimatePicker value={issue.estimate} onChange={(estimate) => update({ estimate })}>
          <PropertyButton aria-label="Estimate. Change estimate">
            <EstimateIcon />
            <span className={issue.estimate === null ? "text-muted-foreground" : undefined}>
              {issue.estimate === null ? "No estimate" : formatEstimate(issue.estimate)}
            </span>
          </PropertyButton>
        </EstimatePicker>
      </PropertyRow>
      <PropertyRow label="Cycle">
        <CyclePicker value={issue.cycle} onChange={(cycle) => update({ cycle })}>
          <PropertyButton aria-label="Cycle. Change cycle">
            <IterationCwIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className={issue.cycle ? "truncate" : "text-muted-foreground"}>{issue.cycle?.name ?? "No cycle"}</span>
          </PropertyButton>
        </CyclePicker>
      </PropertyRow>
      <PropertyRow label="Due date">
        <DueDatePicker value={issue.dueDate} onChange={(dueDate) => update({ dueDate })}>
          <PropertyButton aria-label="Due date. Change due date">
            <CalendarIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className={issue.dueDate ? undefined : "text-muted-foreground"}>
              {issue.dueDate ? formatDueDate(issue.dueDate, "MMM d, yyyy") : "No due date"}
            </span>
          </PropertyButton>
        </DueDatePicker>
      </PropertyRow>

      <div className="mt-3 flex flex-col gap-1.5 border-t border-border/70 pt-3">
        <span className="px-1 text-[12px] text-muted-foreground">Branch</span>
        <button
          type="button"
          onClick={() => copyToClipboard(branch, "Branch name copied")}
          className="group/branch flex h-8 items-center gap-2 rounded-md border border-border/80 bg-muted/30 px-2 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label={`Copy branch name ${branch}`}
        >
          <GitBranchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-mono text-[11.5px]" title={branch}>
            {branch}
          </span>
          <CopyIcon
            className="size-3.5 shrink-0 text-muted-foreground transition-colors duration-150 group-hover/branch:text-foreground"
            aria-hidden="true"
          />
        </button>
      </div>

      <LinkedPullRequests pullRequests={issue.pullRequests} />

      <dl className="mt-3 grid grid-cols-[76px_1fr] gap-x-1 gap-y-1.5 border-t border-border/70 px-1 pt-3 text-[12px]">
        <dt className="text-muted-foreground">Created by</dt>
        <dd className="flex min-w-0 items-center gap-1.5">
          <UserAvatar user={issue.creator} className="size-4" />
          <span className="truncate">{issue.creator.name}</span>
        </dd>
        <dt className="text-muted-foreground">Created</dt>
        <dd>{format(parseISO(issue.createdAt), "MMM d, yyyy")}</dd>
        {issue.completedAt ? (
          <>
            <dt className="text-muted-foreground">Completed</dt>
            <dd>{format(parseISO(issue.completedAt), "MMM d, yyyy")}</dd>
          </>
        ) : null}
      </dl>
    </div>
  );
}

// ─── Header actions ──────────────────────────────────────

function DeleteIssueDialog({
  issue,
  open,
  onOpenChange,
  onDeleted,
}: {
  issue: IssueDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="text-[15px]">Delete {issue.identifier}?</DialogTitle>
          <DialogDescription className="text-[13px]">
            “{issue.title}” and its comments and activity will be permanently deleted. This can’t be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" size="sm" disabled={isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const result = await safeAction(() => deleteIssueAction({ id: issue.id }));
                if (!result.ok) {
                  toast.error("Couldn't delete the issue", { description: result.error });
                  return;
                }
                onOpenChange(false);
                onDeleted();
                toast.success(`${issue.identifier} deleted`);
              })
            }
          >
            {isPending ? "Deleting…" : "Delete issue"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HeaderIconButton({ label, ...props }: React.ComponentProps<typeof Button> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          className="size-7 text-muted-foreground hover:text-foreground"
          {...props}
        />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

// ─── Panel ───────────────────────────────────────────────

export function IssueDetailPanel({ issue: serverIssue, onClose }: { issue: IssueDetail; onClose: () => void }) {
  const { applyPending, updateIssue } = useIssueMutations();
  const { viewer } = useIssueWorkspace();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const issue = applyPending(serverIssue);
  const branch = branchName(issue.identifier, issue.title);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SheetTitle className="sr-only">
        {issue.identifier} {issue.title}
      </SheetTitle>
      <SheetDescription className="sr-only">Issue details, properties, comments and activity.</SheetDescription>

      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border/70 pr-2 pl-4">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
          <span className="rounded border border-border/80 px-1.5 py-px font-mono text-[10px]">{TEAM_KEY}</span>
          <ChevronRightIcon className="size-3 shrink-0" aria-hidden="true" />
          <span className="font-mono text-foreground">{issue.identifier}</span>
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          <HeaderIconButton label="Copy git branch name" onClick={() => copyToClipboard(branch, "Branch name copied")}>
            <GitBranchIcon />
          </HeaderIconButton>
          <HeaderIconButton
            label="Copy issue link"
            onClick={() =>
              copyToClipboard(`${window.location.origin}/issues?issue=${issue.identifier}`, "Issue link copied")
            }
          >
            <LinkIcon />
          </HeaderIconButton>
          {viewer.role === "ADMIN" ? (
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="More actions"
                      className="size-7 text-muted-foreground hover:text-foreground"
                    >
                      <MoreHorizontalIcon />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>More actions</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem variant="destructive" className="text-[13px]" onSelect={() => setConfirmDelete(true)}>
                  <Trash2Icon />
                  Delete issue…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <HeaderIconButton label="Close (Esc)" onClick={onClose}>
            <XIcon />
          </HeaderIconButton>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
        <aside
          aria-label="Properties"
          className="shrink-0 border-b border-border/70 p-3 md:order-last md:w-64 md:overflow-y-auto md:border-b-0 md:border-l"
        >
          <IssueProperties issue={issue} />
        </aside>

        <main className="min-w-0 flex-1 px-6 pt-5 pb-8 md:overflow-y-auto">
          <TitleEditor key={issue.title} value={issue.title} onSave={(title) => updateIssue(issue.id, { title })} />
          <div className="mt-2">
            <DescriptionEditor
              key={issue.description ?? ""}
              value={issue.description}
              onSave={(description) => updateIssue(issue.id, { description })}
            />
          </div>
          <IssueTimeline issue={issue} />
        </main>
      </div>

      <DeleteIssueDialog issue={issue} open={confirmDelete} onOpenChange={setConfirmDelete} onDeleted={onClose} />
    </div>
  );
}
