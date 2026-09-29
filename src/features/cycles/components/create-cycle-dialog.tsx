"use client";

import { addDays, format, parseISO } from "date-fns";
import { CalendarIcon, ChevronRightIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIssueWorkspace } from "@/features/issues/components/issue-workspace";
import { TEAM_KEY } from "@/features/issues/domain";
import type { CycleOption } from "@/features/issues/types";
import { useModKey } from "@/hooks/use-mod-key";
import { safeAction } from "@/lib/safe-action";
import { cn } from "@/lib/utils";

import { createCycleAction } from "../actions";
import { daysBetween, rangesOverlap, todayUtc } from "../domain";

/** Two-week cycles by default: the end date is inclusive, so start + 13 days. */
const DEFAULT_LENGTH_DAYS = 13;

function shiftDate(value: string, days: number) {
  return format(addDays(parseISO(value), days), "yyyy-MM-dd");
}

/** Next number and a start date right after the latest cycle (or today, whichever is later). */
function defaultDraft(cycles: CycleOption[]) {
  const today = todayUtc();
  const nextNumber = Math.max(0, ...cycles.map((cycle) => cycle.number)) + 1;
  const latestEnd = cycles.reduce<string | null>((latest, cycle) => (!latest || cycle.endsAt > latest ? cycle.endsAt : latest), null);
  const dayAfterLatest = latestEnd ? shiftDate(latestEnd, 1) : today;
  const startsAt = dayAfterLatest > today ? dayAfterLatest : today;
  return { name: `Cycle ${nextNumber}`, startsAt, endsAt: shiftDate(startsAt, DEFAULT_LENGTH_DAYS) };
}

function DateField({
  id,
  label,
  value,
  onChange,
  isDisabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  isDisabled?: (date: Date) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseISO(value);
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <span id={`${id}-label`} className="text-[12px] text-muted-foreground">
        {label}
      </span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            aria-labelledby={`${id}-label ${id}`}
            id={id}
            className="h-8 justify-start gap-2 px-2.5 text-[13px] font-normal shadow-none"
          >
            <CalendarIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            {format(selected, "EEE, MMM d, yyyy")}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            required
            selected={selected}
            defaultMonth={selected}
            disabled={isDisabled}
            onSelect={(date) => {
              if (date) onChange(format(date, "yyyy-MM-dd"));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function CreateCycleDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const modKey = useModKey();
  const { options } = useIssueWorkspace();
  const [isPending, startTransition] = useTransition();
  const [draft, setDraft] = useState(() => defaultDraft(options.cycles));

  const length = daysBetween(draft.startsAt, draft.endsAt) + 1;
  // Client-side hint only: the service re-checks overlaps inside a locked transaction.
  const overlapping = options.cycles.find((cycle) => rangesOverlap(cycle, draft));
  const canSubmit = draft.name.trim().length > 0 && length >= 1 && !overlapping && !isPending;

  function submit() {
    if (!canSubmit) return;
    startTransition(async () => {
      const result = await safeAction(() => createCycleAction(draft));
      if (!result.ok) {
        toast.error("Couldn't create the cycle", { description: result.error });
        return;
      }
      onOpenChange(false);
      toast.success(`${result.data.name} created`);
      router.push(`/cycles/${result.data.id}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent
        showCloseButton={false}
        className="top-[18%] translate-y-0 gap-0 p-0 sm:max-w-[440px]"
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
          <DialogTitle className="text-[12px] font-normal text-foreground">New cycle</DialogTitle>
        </div>
        <DialogDescription className="sr-only">Name the cycle and choose its start and end dates.</DialogDescription>

        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="flex flex-col gap-4 px-4 pt-3 pb-4">
            <label htmlFor="new-cycle-name" className="sr-only">
              Name
            </label>
            <input
              id="new-cycle-name"
              autoFocus
              required
              maxLength={80}
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              placeholder="Cycle name"
              className="w-full bg-transparent text-[17px] font-medium tracking-tight outline-none placeholder:text-muted-foreground/60"
            />
            <div className="flex gap-3">
              <DateField
                id="new-cycle-start"
                label="Starts"
                value={draft.startsAt}
                onChange={(startsAt) =>
                  // Moving the start keeps the cycle's length, so the end never lands before it.
                  setDraft((current) => ({ ...current, startsAt, endsAt: shiftDate(startsAt, Math.max(0, length - 1)) }))
                }
              />
              <DateField
                id="new-cycle-end"
                label="Ends"
                value={draft.endsAt}
                onChange={(endsAt) => setDraft((current) => ({ ...current, endsAt }))}
                isDisabled={(date) => format(date, "yyyy-MM-dd") < draft.startsAt}
              />
            </div>
            <p
              className={cn("text-[12px]", overlapping ? "text-destructive" : "text-muted-foreground")}
              role={overlapping ? "alert" : undefined}
            >
              {overlapping
                ? `These dates overlap with “${overlapping.name}” (${format(parseISO(overlapping.startsAt), "MMM d")} – ${format(parseISO(overlapping.endsAt), "MMM d")}).`
                : `${length} ${length === 1 ? "day" : "days"}, both dates included.`}
            </p>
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
              {isPending ? "Creating…" : "Create cycle"}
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

type CreateCycleValue = {
  /** False for members: cycles are admin-managed (FR-11). The server enforces it too. */
  canCreateCycle: boolean;
  openCreateCycle: () => void;
};

const CreateCycleContext = createContext<CreateCycleValue | null>(null);

export function useCreateCycle() {
  const context = useContext(CreateCycleContext);
  if (!context) throw new Error("useCreateCycle must be used within CreateCycleProvider");
  return context;
}

/** The create-cycle dialog, shared by the Cycles page and the command palette. */
export function CreateCycleProvider({ children }: { children: React.ReactNode }) {
  const { viewer } = useIssueWorkspace();
  const [state, setState] = useState({ open: false, key: 0 });
  const canCreateCycle = viewer.role === "ADMIN";

  const openCreateCycle = useCallback(() => {
    // A new key remounts the form, so every open starts from fresh defaults.
    setState((current) => ({ open: true, key: current.key + 1 }));
  }, []);

  const value = useMemo(() => ({ canCreateCycle, openCreateCycle }), [canCreateCycle, openCreateCycle]);

  return (
    <CreateCycleContext.Provider value={value}>
      {children}
      {canCreateCycle ? (
        <CreateCycleDialog
          key={state.key}
          open={state.open}
          onOpenChange={(open) => setState((current) => ({ ...current, open }))}
        />
      ) : null}
    </CreateCycleContext.Provider>
  );
}
