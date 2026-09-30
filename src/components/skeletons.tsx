import { Skeleton } from "@/components/ui/skeleton";

const ROW_WIDTHS = ["w-2/5", "w-1/2", "w-1/3", "w-3/5", "w-2/5", "w-1/2"];

/** List view: status group headers with issue rows. */
export function ListSkeleton() {
  return (
    <div className="flex flex-col" aria-busy="true" aria-label="Loading">
      {[0, 1].map((group) => (
        <div key={group}>
          <div className="flex h-9 items-center gap-2 border-b border-border/60 bg-muted/30 px-4">
            <Skeleton className="size-3.5 rounded-full" />
            <Skeleton className="h-3 w-20" />
          </div>
          {ROW_WIDTHS.slice(0, group === 0 ? 4 : 3).map((width, index) => (
            <div key={index} className="flex h-10 items-center gap-3 border-b border-border/40 px-4">
              <Skeleton className="size-3.5 rounded" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="size-3.5 rounded-full" />
              <Skeleton className={`h-3 ${width}`} />
              <Skeleton className="ml-auto size-5 rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Board view: columns of cards. */
export function BoardSkeleton() {
  return (
    <div className="flex h-[calc(100svh-3rem)] gap-3 overflow-hidden p-4" aria-busy="true" aria-label="Loading">
      {[3, 2, 4, 1].map((cards, column) => (
        <div key={column} className="flex w-[85vw] shrink-0 flex-col gap-2 sm:w-72">
          <div className="flex h-8 items-center gap-2 px-1">
            <Skeleton className="size-3.5 rounded-full" />
            <Skeleton className="h-3 w-20" />
          </div>
          {Array.from({ length: cards }).map((_, index) => (
            <div key={index} className="flex flex-col gap-2.5 rounded-lg border border-border/60 bg-card p-3">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-4/5" />
              <div className="flex items-center gap-2">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-4 w-14 rounded-full" />
                <Skeleton className="ml-auto size-5 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Cycles: a stack of cycle cards with progress bars. */
export function CyclesSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 px-4 py-5 sm:px-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-4 h-3 w-16" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-center gap-4 rounded-lg border border-border/60 px-4 py-3.5">
          <Skeleton className="size-8 rounded-md" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="hidden h-1.5 w-40 rounded-full lg:block" />
        </div>
      ))}
    </div>
  );
}

/** Cycle detail: header, stat strip with progress bar, then issue rows. */
export function CycleDetailSkeleton() {
  return (
    <div className="flex flex-col" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-3 border-b border-border/70 px-4 pt-4 pb-5 sm:px-6">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-5 w-48" />
        <div className="mt-1 flex flex-col gap-4 rounded-lg border border-border/60 p-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
      </div>
      {ROW_WIDTHS.slice(0, 5).map((width, index) => (
        <div key={index} className="flex h-10 items-center gap-3 border-b border-border/40 px-4">
          <Skeleton className="size-3.5 rounded" />
          <Skeleton className="h-3 w-12" />
          <Skeleton className="size-3.5 rounded-full" />
          <Skeleton className={`h-3 ${width}`} />
          <Skeleton className="ml-auto size-5 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Insights: stat tiles above two chart panels. */
export function InsightsSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-5 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex flex-col gap-3 rounded-lg border border-border/60 p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {[0, 1].map((index) => (
          <div key={index} className="flex flex-col gap-4 rounded-lg border border-border/60 p-4">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-48 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
