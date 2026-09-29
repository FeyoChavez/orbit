"use client";

import { differenceInSeconds, format, formatDistanceToNowStrict, parseISO } from "date-fns";
import { CirclePlusIcon } from "lucide-react";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";

import { GitHubIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { addCommentAction } from "@/features/comments/actions";
import { useModKey } from "@/hooks/use-mod-key";
import { safeAction } from "@/lib/safe-action";
import { cn } from "@/lib/utils";

import {
  decodeLabelNames,
  isIssuePriority,
  isIssueStatus,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "../domain";
import type { IssueDetail, TimelineEntry } from "../types";
import { PriorityIcon, StatusIcon } from "./issue-icons";
import { formatDueDate, formatEstimate } from "./pickers";
import { useIssueWorkspace } from "./issue-workspace";

type ActivityEntry = Extract<TimelineEntry, { kind: "activity" }>;
type CommentEntry = Extract<TimelineEntry, { kind: "comment" }>;

function RelativeTime({ iso }: { iso: string }) {
  const date = parseISO(iso);
  const label =
    differenceInSeconds(new Date(), date) < 45 ? "just now" : formatDistanceToNowStrict(date, { addSuffix: true });
  return (
    <time dateTime={iso} title={format(date, "PPpp")} className="text-muted-foreground" suppressHydrationWarning>
      {label}
    </time>
  );
}

function Strong({ children }: { children: React.ReactNode }) {
  return <span className="font-medium text-foreground">{children}</span>;
}

function StatusValue({ value }: { value: string | null }) {
  if (!value || !isIssueStatus(value)) return <Strong>{value ?? "none"}</Strong>;
  return (
    <span className="inline-flex items-center gap-1 align-[-2px]">
      <StatusIcon status={value} title="" className="size-3" />
      <Strong>{STATUS_LABELS[value]}</Strong>
    </span>
  );
}

function PriorityValue({ value }: { value: string | null }) {
  if (!value || !isIssuePriority(value)) return <Strong>{value ?? "none"}</Strong>;
  return (
    <span className="inline-flex items-center gap-1 align-[-3px]">
      <PriorityIcon priority={value} title="" className="size-3.5" />
      <Strong>{PRIORITY_LABELS[value]}</Strong>
    </span>
  );
}

function describeLabels(fromValue: string | null, toValue: string | null) {
  const before = decodeLabelNames(fromValue);
  const after = decodeLabelNames(toValue);
  const added = after.filter((name) => !before.includes(name));
  const removed = before.filter((name) => !after.includes(name));
  const list = (names: string[]) =>
    names.map((name, index) => (
      <span key={name}>
        {index > 0 ? ", " : null}
        <Strong>{name}</Strong>
      </span>
    ));
  return (
    <>
      {added.length > 0 ? <>added {added.length === 1 ? "label" : "labels"} {list(added)}</> : null}
      {added.length > 0 && removed.length > 0 ? " and " : null}
      {removed.length > 0 ? <>removed {removed.length === 1 ? "label" : "labels"} {list(removed)}</> : null}
    </>
  );
}

function PullRequestRef({ pullRequest }: { pullRequest: NonNullable<ActivityEntry["pullRequest"]> }) {
  return (
    <a
      href={pullRequest.url}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-sm font-medium text-foreground underline decoration-border underline-offset-2 transition-colors duration-150 hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {pullRequest.repo}#{pullRequest.number}
      <span className="sr-only"> (opens in GitHub)</span>
    </a>
  );
}

/** One sentence per activity row, e.g. "changed status from Todo to In Progress". */
function describeActivity(entry: ActivityEntry): React.ReactNode {
  const { type, field, fromValue, toValue, pullRequest } = entry;
  if (type === "ISSUE_CREATED") return "created the issue";
  if (type === "PR_LINKED") {
    if (pullRequest) return <>linked pull request <PullRequestRef pullRequest={pullRequest} /></>;
    return <>linked pull request {toValue ? <Strong>{toValue}</Strong> : null}</>;
  }
  // Changes made by the GitHub webhook name the pull request that caused them (FR-15).
  if (pullRequest) {
    return (
      <>
        {describeFieldChange(field, fromValue, toValue)} via <PullRequestRef pullRequest={pullRequest} />
      </>
    );
  }
  return describeFieldChange(field, fromValue, toValue);
}

function describeFieldChange(field: string | null, fromValue: string | null, toValue: string | null): React.ReactNode {
  switch (field) {
    case "status":
      return (
        <>
          changed status from <StatusValue value={fromValue} /> to <StatusValue value={toValue} />
        </>
      );
    case "priority":
      return toValue === "NO_PRIORITY" ? (
        "removed the priority"
      ) : (
        <>
          set priority to <PriorityValue value={toValue} />
        </>
      );
    case "assignee":
      if (!toValue) return <>unassigned <Strong>{fromValue}</Strong></>;
      if (!fromValue) return <>assigned the issue to <Strong>{toValue}</Strong></>;
      return (
        <>
          reassigned from <Strong>{fromValue}</Strong> to <Strong>{toValue}</Strong>
        </>
      );
    case "labels":
      return describeLabels(fromValue, toValue);
    case "estimate":
      return toValue === null ? "removed the estimate" : <>set the estimate to <Strong>{formatEstimate(Number(toValue))}</Strong></>;
    case "cycle":
      return toValue ? <>moved to cycle <Strong>{toValue}</Strong></> : <>removed from cycle <Strong>{fromValue}</Strong></>;
    case "dueDate":
      return toValue ? (
        <>
          set the due date to <Strong>{formatDueDate(toValue, "MMM d, yyyy")}</Strong>
        </>
      ) : (
        "removed the due date"
      );
    case "title":
      return (
        <>
          renamed the issue to <Strong>{toValue}</Strong>
        </>
      );
    case "description":
      return "updated the description";
    default:
      return <>changed {field ?? "the issue"}</>;
  }
}

function ActivityItem({ entry }: { entry: ActivityEntry }) {
  const actorName = entry.actor?.name ?? "GitHub";
  return (
    <li className="relative flex items-start gap-3 py-1.5 pl-0.5 text-[12.5px] leading-5 text-muted-foreground">
      <span className="relative z-10 flex size-5 shrink-0 items-center justify-center rounded-full bg-background">
        {entry.actor ? (
          <UserAvatar user={entry.actor} className="size-4" />
        ) : (
          <GitHubIcon className="size-3.5 text-foreground" />
        )}
      </span>
      <p className="min-w-0 flex-1">
        <Strong>{actorName}</Strong> {describeActivity(entry)} <span aria-hidden="true">·</span>{" "}
        <RelativeTime iso={entry.createdAt} />
      </p>
    </li>
  );
}

function CommentItem({ entry, pending }: { entry: CommentEntry; pending?: boolean }) {
  return (
    <li className={cn("relative py-2 transition-opacity duration-150", pending && "opacity-60")}>
      <article className="rounded-lg border border-border/80 bg-card shadow-xs">
        <header className="flex items-center gap-2 px-3 pt-2.5 text-[12.5px]">
          <UserAvatar user={entry.author} className="size-5" />
          <Strong>{entry.author.name}</Strong>
          {pending ? <span className="text-muted-foreground">Sending…</span> : <RelativeTime iso={entry.createdAt} />}
        </header>
        <div className="px-3 pt-1.5 pb-3 pl-10">
          <Markdown>{entry.body}</Markdown>
        </div>
      </article>
    </li>
  );
}

function CommentComposer({ onSubmit }: { onSubmit: (body: string) => Promise<boolean> }) {
  const modKey = useModKey();
  const [body, setBody] = useState("");
  const canSubmit = body.trim().length > 0;

  function submit() {
    if (!canSubmit) return;
    const text = body;
    setBody("");
    // Restore the draft if the server rejects it, so nothing the user typed is lost.
    void onSubmit(text).then((saved) => !saved && setBody(text));
  }

  return (
    <form
      className="mt-3 rounded-lg border border-border/80 bg-card shadow-xs transition-shadow duration-150 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label htmlFor="comment-body" className="sr-only">
        Leave a comment
      </label>
      <textarea
        id="comment-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
          } else if (event.key === "Escape") {
            event.currentTarget.blur();
          }
        }}
        placeholder="Leave a comment… (markdown supported)"
        rows={2}
        className="block min-h-16 w-full resize-none bg-transparent px-3 pt-2.5 text-[13px] leading-relaxed outline-none field-sizing-content max-h-[40vh] placeholder:text-muted-foreground/70"
      />
      <div className="flex items-center justify-end gap-2 px-2 pb-2">
        <span className="text-[11px] text-muted-foreground">{modKey} ↵ to send</span>
        <Button type="submit" size="sm" variant="secondary" className="h-7 text-[12px]" disabled={!canSubmit}>
          Comment
        </Button>
      </div>
    </form>
  );
}

export function IssueTimeline({ issue }: { issue: IssueDetail }) {
  const { options, viewer } = useIssueWorkspace();
  const [optimisticEntries, addOptimisticComment] = useOptimistic<TimelineEntry[], CommentEntry>(
    issue.timeline,
    (entries, comment) => [...entries, comment],
  );
  const pendingIds = new Set(
    optimisticEntries.filter((entry) => entry.id.startsWith("pending-")).map((entry) => entry.id),
  );

  const commentCount = optimisticEntries.filter((entry) => entry.kind === "comment").length;

  const me = options.users.find((user) => user.id === viewer.id) ?? {
    id: viewer.id,
    name: "You",
    image: null,
    githubLogin: null,
  };

  function addComment(body: string) {
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        addOptimisticComment({
          kind: "comment",
          id: `pending-${crypto.randomUUID()}`,
          createdAt: new Date().toISOString(),
          author: me,
          body,
        });
        const result = await safeAction(() => addCommentAction({ issueId: issue.id, body }));
        if (!result.ok) toast.error("Couldn't post the comment", { description: result.error });
        resolve(result.ok);
      });
    });
  }

  return (
    <section aria-labelledby="activity-heading" className="mt-8 border-t border-border/70 pt-5">
      <h3 id="activity-heading" className="mb-2 flex items-center gap-2 text-[13px] font-medium">
        Activity
        {commentCount > 0 ? (
          <span className="text-[12px] font-normal text-muted-foreground tabular-nums">
            {commentCount} {commentCount === 1 ? "comment" : "comments"}
          </span>
        ) : null}
      </h3>

      {optimisticEntries.length === 0 ? (
        <p className="flex items-center gap-2 py-2 text-[12.5px] text-muted-foreground">
          <CirclePlusIcon className="size-3.5" aria-hidden="true" />
          No activity yet.
        </p>
      ) : (
        <ol className="relative before:absolute before:top-3 before:bottom-3 before:left-[10.5px] before:w-px before:bg-border/80">
          {optimisticEntries.map((entry) =>
            entry.kind === "comment" ? (
              <CommentItem key={entry.id} entry={entry} pending={pendingIds.has(entry.id)} />
            ) : (
              <ActivityItem key={entry.id} entry={entry} />
            ),
          )}
        </ol>
      )}

      <CommentComposer onSubmit={addComment} />
    </section>
  );
}
