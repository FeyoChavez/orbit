"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useMemo, useOptimistic, useState } from "react";

import { cn } from "@/lib/utils";

import { midpointSortOrder, STATUS_ORDER, type IssueStatus } from "../domain";
import type { IssueDetail, IssueListItem } from "../types";
import { BoardCardOverlay } from "./board-card";
import { BoardColumn } from "./board-column";
import { IssueDetailSheet } from "./issue-detail-sheet";
import { useIssueMutations } from "./issue-mutations";

const POLL_INTERVAL_MS = 5_000; // ADR-6: board refetches for freshness

type Columns = Record<IssueStatus, IssueListItem[]>;

function groupByStatus(issues: IssueListItem[]): Columns {
  const columns = Object.fromEntries(STATUS_ORDER.map((status) => [status, [] as IssueListItem[]])) as Columns;
  for (const issue of [...issues].sort((a, b) => a.sortOrder - b.sortOrder)) columns[issue.status].push(issue);
  return columns;
}

const isStatus = (id: string): id is IssueStatus => (STATUS_ORDER as readonly string[]).includes(id);

/** A dnd-kit id is either a column's own droppable id (its status) or an issue id inside one. */
function findColumn(columns: Columns, id: string): IssueStatus | null {
  if (isStatus(id)) return id;
  for (const status of STATUS_ORDER) {
    if (columns[status].some((issue) => issue.id === id)) return status;
  }
  return null;
}

// dnd-kit defaults both space and enter to pick up/drop. Cards use enter to open the detail
// panel instead (see BoardCard), so keyboard dragging is space-only here.
const KEYBOARD_CODES = { start: [KeyboardCode.Space], cancel: [KeyboardCode.Esc], end: [KeyboardCode.Space] };

/**
 * The dnd-kit surface. Column membership is `baseColumns`, computed straight from the
 * server/optimistic `issues` prop on every render, with `dragColumns` as a session-scoped
 * override: null outside a drag, and a live-mutated snapshot while one is in progress (so
 * onDragOver can move a card between columns without touching the real data). Because the
 * override — not an effect — is what resyncs it, the 5s poll or another user's edit can never
 * yank a card the user is holding: as soon as the drag ends the override clears and rendering
 * falls straight back to the freshly recomputed `baseColumns`.
 */
function BoardCanvas({ issues, onOpenIssue }: { issues: IssueListItem[]; onOpenIssue: (identifier: string) => void }) {
  const router = useRouter();
  const { applyPending, updateIssue } = useIssueMutations();
  const visible = useMemo(() => issues.map(applyPending), [issues, applyPending]);
  const baseColumns = useMemo(() => groupByStatus(visible), [visible]);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragColumns, setDragColumns] = useState<Columns | null>(null);
  const columns = dragColumns ?? baseColumns;
  const dragging = dragColumns !== null;

  // ADR-6: poll for changes from other sources (other users, later the GitHub webhook).
  // Paused mid-drag so it never yanks a card the user is holding.
  useEffect(() => {
    const interval = setInterval(() => {
      if (!dragging) router.refresh();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [router, dragging]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: KEYBOARD_CODES }),
  );

  const activeIssue = useMemo(
    () => (activeId ? Object.values(columns).flat().find((issue) => issue.id === activeId) : undefined),
    [columns, activeId],
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      setActiveId(String(event.active.id));
      setDragColumns(baseColumns); // snapshot to mutate live for the rest of this drag
    },
    [baseColumns],
  );

  // Cross-column hover: live-move the card between arrays so the target column visibly makes
  // room and the source column closes the gap. Same-column hovers are left to dnd-kit's own
  // sortable animation and settled once, in handleDragEnd, to avoid fighting it.
  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeIdStr = String(active.id);
    const overIdStr = String(over.id);
    if (activeIdStr === overIdStr) return;

    setDragColumns((current) => {
      if (!current) return current;
      const from = findColumn(current, activeIdStr);
      const to = findColumn(current, overIdStr);
      if (!from || !to || from === to) return current;

      const moved = current[from].find((issue) => issue.id === activeIdStr);
      if (!moved) return current;

      const overItems = current[to];
      const overIndex = overItems.findIndex((issue) => issue.id === overIdStr);
      const insertAt = overIndex >= 0 ? overIndex : overItems.length;

      return {
        ...current,
        [from]: current[from].filter((issue) => issue.id !== activeIdStr),
        [to]: [...overItems.slice(0, insertAt), moved, ...overItems.slice(insertAt)],
      };
    });
  }, []);

  // Drop: settle the final position within its column (arrayMove), then persist with one row
  // update — the new sortOrder (ADR-7 midpoint) and, if the column changed, the new status.
  // Clearing dragColumns hands rendering back to baseColumns, which by then already reflects
  // this same update through the optimistic layer, so there is nothing left to reconcile here.
  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      try {
        if (!over) return;

        const activeIdStr = String(active.id);
        const status = findColumn(columns, activeIdStr);
        if (!status) return;

        const items = columns[status];
        const oldIndex = items.findIndex((issue) => issue.id === activeIdStr);
        if (oldIndex === -1) return;

        const overIndex = items.findIndex((issue) => issue.id === String(over.id));
        const newIndex = overIndex >= 0 ? overIndex : items.length - 1;
        const original = visible.find((issue) => issue.id === activeIdStr);
        const statusChanged = original !== undefined && original.status !== status;
        if (oldIndex === newIndex && !statusChanged) return; // picked up and put back — nothing to persist

        const finalItems = oldIndex === newIndex ? items : arrayMove(items, oldIndex, newIndex);
        const index = finalItems.findIndex((issue) => issue.id === activeIdStr);
        const sortOrder = midpointSortOrder(
          finalItems[index - 1]?.sortOrder ?? null,
          finalItems[index + 1]?.sortOrder ?? null,
        );

        updateIssue(activeIdStr, { sortOrder, ...(statusChanged && { status }) });
      } finally {
        setActiveId(null);
        setDragColumns(null);
      }
    },
    [columns, visible, updateIssue],
  );

  const handleDragCancel = useCallback(() => {
    setActiveId(null);
    setDragColumns(null);
  }, []);

  return (
    <DndContext
      id="board"
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div
        className={cn(
          "flex flex-1 items-start gap-3 overflow-x-auto p-4 sm:snap-none",
          // Suspended mid-drag: dnd-kit's own auto-scroll drives scrollLeft to reveal an
          // off-screen column, and mandatory snap fights a programmatic scroll at rest.
          dragging ? "snap-none" : "snap-x snap-mandatory scroll-px-4",
        )}
      >
        {STATUS_ORDER.map((status) => (
          <BoardColumn key={status} status={status} issues={columns[status]} onOpenIssue={onOpenIssue} />
        ))}
      </div>
      <DragOverlay>{activeIssue ? <BoardCardOverlay issue={activeIssue} /> : null}</DragOverlay>
    </DndContext>
  );
}

/** Client root of /board (FR-07). Mirrors IssuesView: the URL is the source of truth for the open issue. */
export function BoardView({
  issues,
  openIdentifier,
  detail,
}: {
  issues: IssueListItem[];
  openIdentifier: string | null;
  detail: IssueDetail | null;
}) {
  const router = useRouter();
  const [optimisticOpen, setOptimisticOpen] = useOptimistic(openIdentifier);

  const openIssue = useCallback(
    (identifier: string | null) => {
      startTransition(() => {
        setOptimisticOpen(identifier);
        router.push(identifier ? `/board?issue=${identifier}` : "/board", { scroll: false });
      });
    },
    [router, setOptimisticOpen],
  );

  return (
    <>
      <BoardCanvas issues={issues} onOpenIssue={openIssue} />
      <IssueDetailSheet
        openIdentifier={optimisticOpen}
        loadedIdentifier={openIdentifier}
        detail={detail}
        onClose={() => openIssue(null)}
      />
    </>
  );
}
