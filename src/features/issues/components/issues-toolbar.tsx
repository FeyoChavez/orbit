"use client";

import { ListFilterIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS, STATUS_ORDER } from "../domain";
import { EMPTY_FILTERS, hasActiveFilters, UNASSIGNED, type IssueFilters } from "../filters";
import { PriorityIcon, StatusIcon } from "./issue-icons";
import { useIssueWorkspace } from "./issue-workspace";
import { LabelDot, OptionPicker, type PickerOption } from "./pickers";

const SEARCH_DEBOUNCE_MS = 250;

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function FilterButton({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: PickerOption[];
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const active = selected.length > 0;
  const summary = active
    ? selected.length === 1
      ? (options.find((option) => option.value === selected[0])?.label ?? selected[0])
      : `${selected.length} selected`
    : null;

  return (
    <OptionPicker
      multiple
      placeholder={`Filter by ${label.toLowerCase()}…`}
      options={options}
      selected={selected}
      onSelect={(value) => onChange(toggle(selected, value))}
      emptyText={options.length === 0 ? `No ${label.toLowerCase()} yet.` : "No results."}
    >
      <Button
        variant="outline"
        size="xs"
        aria-label={active ? `${label} filter: ${summary}` : `Filter by ${label.toLowerCase()}`}
        className={cn(
          "h-7 gap-1.5 rounded-md px-2 text-[12px] font-normal shadow-none transition-colors duration-150",
          active
            ? "border-brand/30 bg-brand/8 text-foreground hover:bg-brand/12 dark:border-brand/35 dark:bg-brand/12"
            : "border-dashed border-border text-muted-foreground hover:text-foreground",
        )}
      >
        {active ? null : <PlusIcon className="size-3" aria-hidden="true" />}
        <span>{label}</span>
        {summary ? (
          <>
            <span className="text-muted-foreground" aria-hidden="true">
              ·
            </span>
            <span className="max-w-32 truncate font-medium">{summary}</span>
          </>
        ) : null}
      </Button>
    </OptionPicker>
  );
}

export function IssuesToolbar({
  filters,
  onFiltersChange,
  total,
}: {
  filters: IssueFilters;
  onFiltersChange: (filters: IssueFilters) => void;
  total: number;
}) {
  const { options, openCreateIssue } = useIssueWorkspace();

  // Search is typed locally and pushed to the URL after a short pause.
  const [query, setQuery] = useState(filters.q);
  const [syncedQuery, setSyncedQuery] = useState(filters.q);
  if (filters.q !== syncedQuery) {
    // The URL changed from elsewhere (clear filters, back button): follow it.
    setSyncedQuery(filters.q);
    if (filters.q !== query.trim()) setQuery(filters.q);
  }

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ filters, onFiltersChange });
  useEffect(() => {
    latest.current = { filters, onFiltersChange };
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  function onQueryChange(value: string) {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { filters: current, onFiltersChange: apply } = latest.current;
      if (value.trim() !== current.q) apply({ ...current, q: value.trim() });
    }, SEARCH_DEBOUNCE_MS);
  }

  const active = hasActiveFilters(filters);

  return (
    <div className="sticky top-12 z-[5] flex flex-wrap items-center gap-2 border-b border-border/70 bg-background/90 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="relative w-full sm:w-56">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          id="issues-search"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              onQueryChange("");
            }
          }}
          placeholder="Search issues…"
          aria-label="Search issues by title or identifier"
          className="h-7 w-full rounded-md border border-border/80 bg-muted/30 pr-2 pl-7 text-[13px] transition-colors duration-150 outline-none placeholder:text-muted-foreground hover:bg-muted/50 focus-visible:border-ring focus-visible:bg-background focus-visible:ring-[3px] focus-visible:ring-ring/40 [&::-webkit-search-cancel-button]:hidden"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filters">
        <ListFilterIcon className="mr-0.5 hidden size-3.5 text-muted-foreground sm:block" aria-hidden="true" />
        <FilterButton
          label="Status"
          selected={filters.status}
          onChange={(status) => onFiltersChange({ ...filters, status: status as IssueFilters["status"] })}
          options={STATUS_ORDER.map((status) => ({
            value: status,
            label: STATUS_LABELS[status],
            icon: <StatusIcon status={status} title="" />,
          }))}
        />
        <FilterButton
          label="Priority"
          selected={filters.priority}
          onChange={(priority) => onFiltersChange({ ...filters, priority: priority as IssueFilters["priority"] })}
          options={PRIORITY_ORDER.map((priority) => ({
            value: priority,
            label: PRIORITY_LABELS[priority],
            icon: <PriorityIcon priority={priority} title="" />,
          }))}
        />
        <FilterButton
          label="Assignee"
          selected={filters.assignee}
          onChange={(assignee) => onFiltersChange({ ...filters, assignee })}
          options={[
            { value: UNASSIGNED, label: "No assignee", icon: <UserAvatar user={null} className="size-4" /> },
            ...options.users
              .filter((user) => user.githubLogin)
              .map((user) => ({
                value: user.githubLogin!.toLowerCase(),
                label: user.name,
                keywords: [user.githubLogin!],
                icon: <UserAvatar user={user} className="size-4" />,
              })),
          ]}
        />
        <FilterButton
          label="Label"
          selected={filters.label}
          onChange={(label) => onFiltersChange({ ...filters, label })}
          options={options.labels.map((label) => ({
            value: label.name,
            label: label.name,
            icon: <LabelDot color={label.color} />,
          }))}
        />
        {active ? (
          <Button
            variant="ghost"
            size="xs"
            className="h-7 gap-1 px-2 text-[12px] font-normal text-muted-foreground hover:text-foreground"
            onClick={() => {
              clearTimeout(timer.current);
              onFiltersChange(EMPTY_FILTERS);
            }}
          >
            <XIcon className="size-3" aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>

      <div className="ml-auto flex items-center gap-3">
        <span className="text-[12px] text-muted-foreground tabular-nums" aria-live="polite">
          {total} {total === 1 ? "issue" : "issues"}
        </span>
        <Button size="sm" className="h-7 gap-1.5 px-2.5 text-[12px]" onClick={() => openCreateIssue()}>
          <PlusIcon className="size-3.5" aria-hidden="true" />
          New issue
        </Button>
      </div>
    </div>
  );
}
