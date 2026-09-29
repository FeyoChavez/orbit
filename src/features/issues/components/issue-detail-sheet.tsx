"use client";

import { FileQuestionIcon } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

import type { IssueDetail } from "../types";
import { IssueDetailPanel } from "./issue-detail";

function DetailSkeleton() {
  return (
    <div className="flex h-full flex-col" aria-busy="true" aria-label="Loading issue">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/70 px-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="ml-auto size-6" />
        <Skeleton className="size-6" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex flex-1 flex-col gap-3 px-6 py-6">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="mt-8 h-3 w-20" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-2/5" />
        </div>
        <div className="hidden w-64 flex-col gap-3 border-l border-border/70 p-4 md:flex">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-3 w-14" />
              <Skeleton className="h-3 flex-1" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Right-side panel for `?issue=ENG-n`. Opens instantly with a skeleton while the server loads it. */
export function IssueDetailSheet({
  openIdentifier,
  loadedIdentifier,
  detail,
  onClose,
}: {
  /** Optimistic: the issue the user just asked for. */
  openIdentifier: string | null;
  /** The issue the server rendered `detail` for. */
  loadedIdentifier: string | null;
  detail: IssueDetail | null;
  onClose: () => void;
}) {
  const isLoaded = openIdentifier !== null && openIdentifier === loadedIdentifier;

  return (
    <Sheet open={openIdentifier !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 p-0 sm:max-w-[min(820px,100vw)] data-[state=open]:duration-300"
        onOpenAutoFocus={(event) => {
          // Focus the panel, not its first button: that would pop the button's tooltip and make
          // the first Escape close the tooltip instead of the panel.
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        onEscapeKeyDown={(event) => {
          // Escape inside an inline editor cancels the edit instead of closing the panel.
          const active = document.activeElement;
          if (active instanceof HTMLElement && active.matches("textarea, input")) event.preventDefault();
        }}
      >
        {isLoaded && detail ? (
          <IssueDetailPanel key={detail.id} issue={detail} onClose={onClose} />
        ) : isLoaded ? (
          <>
            <SheetTitle className="sr-only">Issue not found</SheetTitle>
            <SheetDescription className="sr-only">{openIdentifier} does not exist.</SheetDescription>
            <EmptyState
              icon={FileQuestionIcon}
              title={`${openIdentifier} not found`}
              description="It may have been deleted, or the link is wrong."
            />
          </>
        ) : (
          <>
            <SheetTitle className="sr-only">Loading {openIdentifier}</SheetTitle>
            <SheetDescription className="sr-only">The issue is loading.</SheetDescription>
            <DetailSkeleton />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
