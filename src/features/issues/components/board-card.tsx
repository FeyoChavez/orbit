"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";

import { PRIORITY_LABELS, STATUS_LABELS } from "../domain";
import type { IssueListItem } from "../types";
import { PriorityIcon } from "./issue-icons";
import { EstimateIcon, LabelDot } from "./pickers";

const MAX_CARD_LABELS = 2;

function CardBody({ issue }: { issue: IssueListItem }) {
  const extraLabels = issue.labels.length - MAX_CARD_LABELS;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[12px] text-muted-foreground tabular-nums">{issue.identifier}</span>
        <PriorityIcon priority={issue.priority} title="" />
      </div>

      <p className="line-clamp-2 text-[13px] leading-snug text-foreground">{issue.title}</p>

      <div className="flex items-center gap-1.5">
        {issue.labels.slice(0, MAX_CARD_LABELS).map((label) => (
          <span
            key={label.id}
            className="flex h-5 items-center gap-1.5 rounded-full border border-border/80 px-2 text-[11px] text-muted-foreground"
          >
            <LabelDot color={label.color} />
            {label.name}
          </span>
        ))}
        {extraLabels > 0 ? (
          <span className="flex h-5 items-center rounded-full border border-border/80 px-1.5 text-[11px] text-muted-foreground">
            +{extraLabels}
          </span>
        ) : null}

        <span className="ml-auto flex items-center gap-2">
          {issue.estimate !== null ? (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <EstimateIcon className="size-3" />
              <span className="sr-only">Estimate</span>
              {issue.estimate}
            </span>
          ) : null}
          <UserAvatar user={issue.assignee} />
        </span>
      </div>
    </>
  );
}

// `relative` makes the card the containing block for its sr-only (position: absolute) labels.
// Without it they resolve against the app shell's <main>, escape the column's overflow clip and
// stretch the whole page wide and tall.
const cardClass =
  "relative flex w-full select-none flex-col gap-2.5 rounded-lg border border-border/60 bg-card p-3 text-left shadow-xs transition-[box-shadow,opacity,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

/** Floating copy that follows the pointer/key focus while dragging (DragOverlay). Not itself sortable. */
export function BoardCardOverlay({ issue }: { issue: IssueListItem }) {
  return (
    <div aria-hidden="true" className={cn(cardClass, "cursor-grabbing rotate-2 shadow-lg")}>
      <CardBody issue={issue} />
    </div>
  );
}

/** A card in a column: draggable (mouse, touch press-and-hold, or keyboard) and clickable to open the detail panel. */
export function BoardCard({ issue, onOpen }: { issue: IssueListItem; onOpen: (identifier: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: issue.id,
    data: { status: issue.status },
  });

  return (
    <button
      type="button"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={`${issue.identifier}: ${issue.title}. ${STATUS_LABELS[issue.status]}, priority ${PRIORITY_LABELS[issue.priority]}${issue.assignee ? `, assigned to ${issue.assignee.name}` : ""}.`}
      aria-roledescription="Draggable issue card. Press space to pick up, arrow keys to move, space to drop, escape to cancel, enter to open."
      onClick={() => onOpen(issue.identifier)}
      onKeyDown={(event) => {
        // dnd-kit's own keydown handler first, so space (pick up / drop, scoped to space-only
        // in board-view's KeyboardSensor) and escape (cancel) still reach it — spreading
        // {...listeners} above and then declaring onKeyDown again would otherwise replace it
        // outright, since JSX keeps only the last handler for a given prop. Enter is left free
        // for opening the panel instead of the native button's default click-on-Enter.
        listeners?.onKeyDown?.(event);
        if (event.key === "Enter" && !isDragging) {
          event.preventDefault();
          onOpen(issue.identifier);
        }
      }}
      className={cn(
        cardClass,
        // manipulation (not none) keeps native swipe scrolling for the delay-based TouchSensor;
        // the callout rule stops iOS showing its long-press menu over a press-and-hold drag.
        "cursor-grab touch-manipulation [-webkit-touch-callout:none] hover:border-border active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
    >
      <CardBody issue={issue} />
    </button>
  );
}
