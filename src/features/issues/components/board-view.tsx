"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  type RefObject,
} from "react";

import { cn } from "@/lib/utils";

import { intersectionRatio, scrollOffsetFor } from "../board-scroll";
import { midpointSortOrder, STATUS_LABELS, STATUS_ORDER, type IssueStatus } from "../domain";
import type { IssueDetail, IssueListItem } from "../types";
import { BoardCardOverlay } from "./board-card";
import { BoardColumn } from "./board-column";
import { StatusIcon } from "./issue-icons";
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

// How much of a column must be visible for it to count as "current" in MobileColumnNav — shared
// between the live IntersectionObserver and the post-jump resync so they never disagree.
const VISIBLE_THRESHOLD = 0.6;

/**
 * Below `sm` only one column fits on screen, so this chip row shows every status with its count,
 * marks the one in view and jumps to a column on click (mouse and keyboard users can't swipe).
 */
function MobileColumnNav({ columns, scrollerRef }: { columns: Columns; scrollerRef: RefObject<HTMLDivElement | null> }) {
  const [current, setCurrent] = useState<IssueStatus>(STATUS_ORDER[0]);
  const navRef = useRef<HTMLElement>(null);
  // Set while a jumpTo's smooth scroll is in flight, so the observer doesn't flicker the active
  // chip through every column it scrolls past on the way to the target.
  const jumpingRef = useRef(false);
  const jumpFallbackRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Keep the active chip in view. scrollTo on the row itself, not scrollIntoView, so the page
  // never jumps vertically when the user is scrolled down a long column.
  useEffect(() => {
    const nav = navRef.current;
    const chip = nav?.querySelector(`[data-chip="${current}"]`);
    if (!nav || !chip) return;
    nav.scrollTo({
      left: scrollOffsetFor(nav.getBoundingClientRect().left, chip.getBoundingClientRect().left, nav.scrollLeft),
      behavior: "smooth",
    });
  }, [current]);

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (jumpingRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting) setCurrent((entry.target as HTMLElement).dataset.status as IssueStatus);
        }
      },
      { root, threshold: VISIBLE_THRESHOLD },
    );
    root.querySelectorAll("[data-status]").forEach((column) => observer.observe(column));
    return () => observer.disconnect();
  }, [scrollerRef]);

  // Ends the post-jump suppression window and resyncs `current` from actual layout — not just
  // clearing the flag and trusting the optimistic guess, since a jump can be interrupted (a manual
  // swipe, or scroll-snap settling on a neighbor) before reaching its target. Uses the same
  // threshold as the observer above so the two mechanisms agree on what counts as "current."
  const endJump = useCallback(() => {
    jumpingRef.current = false;
    clearTimeout(jumpFallbackRef.current);
    const root = scrollerRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    const entries = [...root.querySelectorAll<HTMLElement>("[data-status]")].map((column) => {
      const rect = column.getBoundingClientRect();
      return {
        status: column.dataset.status as IssueStatus,
        ratio: intersectionRatio(rootRect.left, rootRect.right, rect.left, rect.right),
      };
    });
    const best = entries.reduce<{ status: IssueStatus; ratio: number } | null>(
      (max, entry) => (!max || entry.ratio > max.ratio ? entry : max),
      null,
    );
    if (best && best.ratio >= VISIBLE_THRESHOLD) setCurrent(best.status);
  }, [scrollerRef]);

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    // Chrome/Firefox fire `scrollend` once the scroll (and any snap settling) truly stops, giving
    // an exact end point instead of a guessed delay; the fixed-delay timer armed in jumpTo is a
    // backstop regardless (Safari lacks `scrollend`, and a jump to the already-active column never
    // scrolls at all, so no scroll event — let alone `scrollend` — would otherwise fire for it).
    if (!("onscrollend" in window)) return;
    root.addEventListener("scrollend", endJump);
    return () => root.removeEventListener("scrollend", endJump);
  }, [scrollerRef, endJump]);

  useEffect(() => () => clearTimeout(jumpFallbackRef.current), []);

  function jumpTo(status: IssueStatus) {
    const scroller = scrollerRef.current;
    const column = scroller?.querySelector(`[data-status="${status}"]`);
    if (!scroller || !column) return;
    setCurrent(status); // optimistic: don't wait on the observer to confirm what the user just chose
    jumpingRef.current = true;
    clearTimeout(jumpFallbackRef.current);
    jumpFallbackRef.current = setTimeout(endJump, 700);
    scroller.scrollTo({
      left: scrollOffsetFor(scroller.getBoundingClientRect().left, column.getBoundingClientRect().left, scroller.scrollLeft),
      behavior: "smooth",
    });
  }

  return (
    <nav
      ref={navRef}
      aria-label="Board columns"
      className="flex shrink-0 scrollbar-none gap-1.5 overflow-x-auto border-b border-border/70 bg-background px-4 py-2 sm:hidden"
    >
      {STATUS_ORDER.map((status) => {
        const active = status === current;
        return (
          <button
            key={status}
            type="button"
            data-chip={status}
            onClick={() => jumpTo(status)}
            aria-current={active ? "true" : undefined}
            className={cn(
              "flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-[12px] transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
              active
                ? "border-brand/30 bg-brand/8 text-foreground dark:border-brand/35 dark:bg-brand/12"
                : "border-border/80 text-muted-foreground hover:text-foreground",
            )}
          >
            <StatusIcon status={status} title="" />
            {STATUS_LABELS[status]}
            <span className="text-muted-foreground tabular-nums">{columns[status].length}</span>
          </button>
        );
      })}
    </nav>
  );
}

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
  const scrollerRef = useRef<HTMLDivElement>(null);
  const movedThisFrameRef = useRef(false);
  const lastOverIdRef = useRef<UniqueIdentifier | null>(null);

  // ADR-6: poll for changes from other sources (other users, later the GitHub webhook).
  // Paused mid-drag so it never yanks a card the user is holding.
  useEffect(() => {
    const interval = setInterval(() => {
      if (!dragging) router.refresh();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [router, dragging]);

  // Touch needs a press-and-hold: with a distance constraint, any swipe that starts on a card
  // picks it up, and on a phone nearly the whole column is cards, so the board couldn't scroll.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: KEYBOARD_CODES }),
  );

  const activeIssue = useMemo(
    () => (activeId ? Object.values(columns).flat().find((issue) => issue.id === activeId) : undefined),
    [columns, activeId],
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      setActiveId(String(event.active.id));
      lastOverIdRef.current = null;
      setDragColumns(baseColumns); // snapshot to mutate live for the rest of this drag
    },
    [baseColumns],
  );

  // Cross-column hover: live-move the card between arrays so the target column visibly makes
  // room and the source column closes the gap. Same-column hovers are left to dnd-kit's own
  // sortable animation and settled once, in handleDragEnd, to avoid fighting it.
  // After a cross-column move the layout shifts, and collision detection can report the old
  // column again before the new layout is measured — the card ping-pongs between the two until
  // React hits "Maximum update depth exceeded". Collision detection holds the last target for
  // the frame after a move (as in dnd-kit's multiple-containers example); once it's released,
  // the real target is reported again, so a fast sweep still ends up in the right column.
  useEffect(() => {
    const frame = requestAnimationFrame(() => (movedThisFrameRef.current = false));
    return () => cancelAnimationFrame(frame);
  }, [dragColumns]);

  const collisionDetection = useCallback<CollisionDetection>((args) => {
    if (movedThisFrameRef.current && lastOverIdRef.current !== null) return [{ id: lastOverIdRef.current }];
    const collisions = closestCorners(args);
    const first = getFirstCollision(collisions, "id");
    if (first !== null) lastOverIdRef.current = first;
    return collisions;
  }, []);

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

      movedThisFrameRef.current = true;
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
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {/* Exactly the viewport below the 3rem top bar: the row's horizontal scrollbar stays on
          screen instead of under the longest column, and each column scrolls on its own. */}
      <div className="flex h-[calc(100svh-3rem)] flex-col">
        <MobileColumnNav columns={columns} scrollerRef={scrollerRef} />
        <div
          ref={scrollerRef}
          className={cn(
            "flex min-h-0 flex-1 gap-3 overflow-x-auto p-4 max-sm:scrollbar-none sm:snap-none",
            // Suspended mid-drag: dnd-kit's own auto-scroll drives scrollLeft to reveal an
            // off-screen column, and mandatory snap fights a programmatic scroll at rest.
            dragging ? "snap-none" : "snap-x snap-mandatory scroll-px-4",
          )}
        >
          {STATUS_ORDER.map((status) => (
            <BoardColumn key={status} status={status} issues={columns[status]} onOpenIssue={onOpenIssue} />
          ))}
        </div>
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
