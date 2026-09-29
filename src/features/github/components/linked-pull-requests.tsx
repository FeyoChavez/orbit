"use client";

import {
  ArrowUpRightIcon,
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestIcon,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";

import type { LinkedPullRequest } from "@/features/issues/types";
import type { PullRequestState } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

// Color is only on the icon (non-text, 3:1); the state label stays muted text for AA contrast.
const STATE_META: Record<PullRequestState, { label: string; icon: LucideIcon; className: string }> = {
  OPEN: { label: "Open", icon: GitPullRequestIcon, className: "text-emerald-600 dark:text-emerald-400" },
  MERGED: { label: "Merged", icon: GitMergeIcon, className: "text-brand" },
  CLOSED: { label: "Closed", icon: GitPullRequestClosedIcon, className: "text-rose-600 dark:text-rose-400" },
};

/** Pull requests linked by the GitHub webhook (FR-15). Renders nothing until one is linked. */
export function LinkedPullRequests({ pullRequests }: { pullRequests: LinkedPullRequest[] }) {
  const headingId = useId();
  if (pullRequests.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className="mt-3 flex flex-col gap-1 border-t border-border/70 pt-3">
      {/* Same visual weight as the sidebar's other labels ("Branch"); a heading so it's navigable. */}
      <h3 id={headingId} className="px-1 text-[12px] font-normal text-muted-foreground">
        Pull requests
      </h3>
      <ul className="flex flex-col gap-0.5">
        {pullRequests.map((pr) => {
          const { label, icon: Icon, className } = STATE_META[pr.state];
          return (
            <li key={pr.id}>
              <a
                href={pr.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group/pr flex h-8 items-center gap-2 rounded-md px-1.5 text-[12px] transition-colors duration-150 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <Icon className={cn("size-3.5 shrink-0", className)} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate" title={`${pr.repo}#${pr.number}`}>
                  <span className="text-muted-foreground">{pr.repo.split("/")[1] ?? pr.repo}</span>{" "}
                  <span className="font-mono text-[11.5px]">#{pr.number}</span>
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{label}</span>
                <span className="sr-only">(opens in GitHub)</span>
                <ArrowUpRightIcon
                  className="size-3 shrink-0 text-muted-foreground transition-colors duration-150 group-hover/pr:text-foreground"
                  aria-hidden="true"
                />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
