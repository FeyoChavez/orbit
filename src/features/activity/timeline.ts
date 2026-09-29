import type { TimelineEntry } from "@/features/issues/types";

/** Comments and activity in one chronological stream, oldest first. Ties keep activity first. */
export function mergeTimeline(entries: TimelineEntry[]): TimelineEntry[] {
  return [...entries].sort((a, b) => {
    const byTime = a.createdAt.localeCompare(b.createdAt);
    if (byTime !== 0) return byTime;
    if (a.kind !== b.kind) return a.kind === "activity" ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
}
