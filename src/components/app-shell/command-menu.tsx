"use client";

import { CircleSlashIcon, IterationCwIcon, PlusIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useCreateCycle } from "@/features/cycles/components/create-cycle-dialog";
import { formatCycleRange, sortCyclesByRelevance, todayUtc } from "@/features/cycles/domain";
import { getIssueSummaryAction, searchIssuesAction } from "@/features/issues/actions";
import { StatusIcon } from "@/features/issues/components/issue-icons";
import { useIssueMutations } from "@/features/issues/components/issue-mutations";
import { useIssueWorkspace } from "@/features/issues/components/issue-workspace";
import { IDENTIFIER_PATTERN, STATUS_LABELS, STATUS_ORDER, type IssueStatus } from "@/features/issues/domain";
import type { CycleOption, IssueSearchResult, IssueSummary } from "@/features/issues/types";
import { safeAction } from "@/lib/safe-action";

import { NAV_ITEMS } from "./nav";

const SEARCH_DEBOUNCE_MS = 250;

// cmdk styling for a Command mounted inside a Dialog, copied from CommandDialog's own Command
// (components/ui/command.tsx) — that wrapper doesn't expose `shouldFilter`, which mixing static
// commands with async search results needs, so the palette is composed by hand here instead.
const commandClassName =
  "**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]]:px-2 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5";

type CommandMenuContextValue = { open: () => void };

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null);

export function useCommandMenu() {
  const context = useContext(CommandMenuContext);
  if (!context) throw new Error("useCommandMenu must be used within CommandMenuProvider");
  return context;
}

function matches(label: string, query: string) {
  return label.toLowerCase().includes(query.trim().toLowerCase());
}

/**
 * "Move to cycle" targets for the open issue: every cycle but its own, most relevant first.
 * Past cycles only show up once the user types, to keep the list short.
 */
function paletteCycles(cycles: readonly CycleOption[], currentCycleId: string | null, query: string, today: string) {
  const typing = query.trim() !== "";
  return sortCyclesByRelevance(
    cycles.filter((cycle) => cycle.id !== currentCycleId),
    today,
  ).filter((cycle) => (typing ? matches(`Move to cycle ${cycle.name}`, query) : cycle.phase !== "past"));
}

/**
 * Cmd/Ctrl+K palette (FR-12): create an issue, jump to one by identifier or title, navigate
 * views, and change the status or cycle of the open issue (when one is open, via `?issue=`).
 * Admins can also create a cycle (FR-11).
 */
export function CommandMenuProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openCreateIssue, options } = useIssueWorkspace();
  const { updateIssue } = useIssueMutations();
  const { canCreateCycle, openCreateCycle } = useCreateCycle();
  const rawOpenIdentifier = searchParams.get("issue");
  const openIdentifier = rawOpenIdentifier && IDENTIFIER_PATTERN.test(rawOpenIdentifier) ? rawOpenIdentifier : null;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IssueSearchResult[]>([]);
  const [openIssue, setOpenIssue] = useState<IssueSummary | null>(null);

  const setOpen = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setQuery("");
      setResults([]);
    }
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen(!isOpen);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, setOpen]);

  // Debounced issue search as the user types. When the query is empty there is nothing to fetch
  // — `visibleResults` below renders an empty list itself rather than this effect resetting state.
  // `latestQuery` guards against a slower, now-stale request (e.g. for "e") resolving after a
  // faster, newer one (e.g. for "eng-9") and overwriting its results — same guard issues-toolbar's
  // own debounce uses via its `latest` ref.
  const latestQuery = useRef(query);
  useEffect(() => {
    latestQuery.current = query;
  });
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const timer = setTimeout(async () => {
      const result = await safeAction(() => searchIssuesAction({ q: trimmed }));
      if (latestQuery.current.trim() !== trimmed) return;
      setResults(result.ok ? result.data : []);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const visibleResults = query.trim() ? results : [];

  // Resolve the currently open issue's id, status and cycle, for "change status" and "move to
  // cycle". An exact lookup, not
  // `searchIssues`'s `contains` match: a low identifier like ENG-1 is a substring of every
  // ENG-1x/ENG-100+ issue and would get pushed out of that search's 8-row cap. Same pattern as
  // the effects above: rendering guards on `isOpen && openIdentifier` itself instead of the
  // effect resetting state for the inapplicable case.
  useEffect(() => {
    if (!isOpen || !openIdentifier) return;
    let cancelled = false;
    void safeAction(() => getIssueSummaryAction({ identifier: openIdentifier })).then((result) => {
      if (cancelled) return;
      setOpenIssue(result.ok && result.data ? result.data : null);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, openIdentifier]);
  const resolvedOpenIssue = isOpen && openIdentifier ? openIssue : null;

  const run = useCallback((action: () => void) => {
    setOpen(false);
    action();
  }, [setOpen]);

  const changeStatus = useCallback(
    (status: IssueStatus) => {
      if (!resolvedOpenIssue) return;
      run(() => updateIssue(resolvedOpenIssue.id, { status }));
    },
    [resolvedOpenIssue, run, updateIssue],
  );

  const moveToCycle = useCallback(
    (cycle: { id: string; name: string } | null) => {
      if (!resolvedOpenIssue) return;
      // Same optimistic path as the detail panel's cycle picker, so the change is logged (FR-09).
      run(() => updateIssue(resolvedOpenIssue.id, { cycle }));
    },
    [resolvedOpenIssue, run, updateIssue],
  );

  const value = useMemo(() => ({ open: () => setOpen(true) }), [setOpen]);

  const filteredNav = NAV_ITEMS.filter((item) => matches(item.title, query));
  const showCreate = matches("Create issue", query);
  const showCreateCycle = canCreateCycle && matches("Create cycle", query);
  const statusOptions = resolvedOpenIssue
    ? STATUS_ORDER.filter((status) => status !== resolvedOpenIssue.status && matches(STATUS_LABELS[status], query))
    : [];
  // The palette only renders once opened (client-side), so reading the clock here can't cause a hydration mismatch.
  const today = todayUtc();
  const cycleOptions = resolvedOpenIssue ? paletteCycles(options.cycles, resolvedOpenIssue.cycleId, query, today) : [];
  const showRemoveFromCycle = resolvedOpenIssue?.cycleId != null && matches("Remove from cycle", query);

  return (
    <CommandMenuContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="top-[20%] translate-y-0 overflow-hidden p-0 sm:max-w-[560px]"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Command menu</DialogTitle>
            <DialogDescription>Search for a page or command</DialogDescription>
          </DialogHeader>
          <Command shouldFilter={false} className={commandClassName}>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Type a command, or search issues by title or ENG-…"
              className="text-[14px]"
            />
            <CommandList>
              <CommandEmpty className="py-8 text-center text-[13px] text-muted-foreground">
                No results.
              </CommandEmpty>

              {showCreate ? (
                <CommandGroup heading="Issue">
                  <CommandItem
                    value="create-issue"
                    onSelect={() => run(() => openCreateIssue())}
                    className="gap-3 text-[13px]"
                  >
                    <PlusIcon className="text-muted-foreground" aria-hidden="true" />
                    Create issue
                    <KbdGroup className="ml-auto">
                      <Kbd>C</Kbd>
                    </KbdGroup>
                  </CommandItem>
                </CommandGroup>
              ) : null}

              {statusOptions.length > 0 ? (
                <CommandGroup heading="Change status">
                  {statusOptions.map((status) => (
                    <CommandItem
                      key={status}
                      value={`status-${status}`}
                      onSelect={() => changeStatus(status)}
                      className="gap-3 text-[13px]"
                    >
                      <StatusIcon status={status} title="" />
                      Change status to {STATUS_LABELS[status]}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}

              {cycleOptions.length > 0 || showRemoveFromCycle ? (
                <CommandGroup heading="Move to cycle">
                  {cycleOptions.map((cycle) => (
                    <CommandItem
                      key={cycle.id}
                      value={`cycle-${cycle.id}`}
                      onSelect={() => moveToCycle({ id: cycle.id, name: cycle.name })}
                      className="gap-3 text-[13px]"
                    >
                      <IterationCwIcon className="text-muted-foreground" aria-hidden="true" />
                      <span className="truncate">Move to {cycle.name}</span>
                      <span className="ml-auto shrink-0 text-[12px] text-muted-foreground">
                        {cycle.phase === "current" ? "Current · " : ""}
                        {formatCycleRange(cycle, today)}
                      </span>
                    </CommandItem>
                  ))}
                  {showRemoveFromCycle ? (
                    <CommandItem value="cycle-remove" onSelect={() => moveToCycle(null)} className="gap-3 text-[13px]">
                      <CircleSlashIcon className="text-muted-foreground" aria-hidden="true" />
                      Remove from cycle
                    </CommandItem>
                  ) : null}
                </CommandGroup>
              ) : null}

              {showCreateCycle ? (
                <CommandGroup heading="Cycle">
                  <CommandItem
                    value="create-cycle"
                    onSelect={() => run(() => openCreateCycle())}
                    className="gap-3 text-[13px]"
                  >
                    <PlusIcon className="text-muted-foreground" aria-hidden="true" />
                    Create cycle
                  </CommandItem>
                </CommandGroup>
              ) : null}

              {filteredNav.length > 0 ? (
                <CommandGroup heading="Navigation">
                  {filteredNav.map((item) => (
                    <CommandItem
                      key={item.href}
                      value={`nav-${item.href}`}
                      onSelect={() => run(() => router.push(item.href))}
                      className="gap-3 text-[13px]"
                    >
                      <item.icon className="text-muted-foreground" aria-hidden="true" />
                      Go to {item.title}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}

              {visibleResults.length > 0 ? (
                <CommandGroup heading="Issues">
                  {visibleResults.map((issue) => (
                    <CommandItem
                      key={issue.id}
                      value={`issue-${issue.id}`}
                      onSelect={() => run(() => router.push(`/issues?issue=${issue.identifier}`))}
                      className="gap-3 text-[13px]"
                    >
                      <StatusIcon status={issue.status} title="" />
                      <span className="shrink-0 font-mono text-[12px] text-muted-foreground">
                        {issue.identifier}
                      </span>
                      <span className="truncate">{issue.title}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </CommandMenuContext.Provider>
  );
}
