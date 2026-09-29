"use client";

import { format, parseISO } from "date-fns";
import { CheckIcon, IterationCwIcon, TriangleIcon } from "lucide-react";
import { useState } from "react";

import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import {
  ESTIMATE_OPTIONS,
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  STATUS_LABELS,
  STATUS_ORDER,
  type IssuePriority,
  type IssueStatus,
} from "../domain";
import type { CycleOption, LabelOption, UserOption } from "../types";
import { PriorityIcon, StatusIcon } from "./issue-icons";
import { useIssueWorkspace } from "./issue-workspace";

// ─── Generic searchable picker ───────────────────────────

export type PickerOption = {
  value: string;
  label: string;
  icon?: React.ReactNode;
  /** Extra text cmdk matches on (e.g. a GitHub login). */
  keywords?: string[];
};

type OptionPickerProps = {
  options: PickerOption[];
  selected: string[];
  onSelect: (value: string) => void;
  /** Keep the popover open after a selection (multi-select). */
  multiple?: boolean;
  placeholder: string;
  emptyText?: string;
  align?: "start" | "center" | "end";
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export function OptionPicker({
  options,
  selected,
  onSelect,
  multiple = false,
  placeholder,
  emptyText = "No results.",
  align = "start",
  children,
  footer,
}: OptionPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align={align}
        className="w-60 p-0"
        onClick={(event) => event.stopPropagation()}
      >
        <Command>
          <CommandInput placeholder={placeholder} className="h-9 text-[13px]" />
          <CommandList className="max-h-72">
            <CommandEmpty className="py-6 text-center text-[13px] text-muted-foreground">{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = selected.includes(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    value={`${option.label} ${option.value}`}
                    keywords={option.keywords}
                    onSelect={() => {
                      onSelect(option.value);
                      if (!multiple) setOpen(false);
                    }}
                    className="h-8 gap-2.5 text-[13px]"
                  >
                    {multiple ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border border-border transition-colors duration-150",
                          isSelected && "border-brand bg-brand text-brand-foreground",
                        )}
                      >
                        {isSelected ? <CheckIcon className="size-2.5! text-brand-foreground!" strokeWidth={3} /> : null}
                      </span>
                    ) : null}
                    {option.icon}
                    <span className="truncate">{option.label}</span>
                    {!multiple && isSelected ? <CheckIcon className="ml-auto size-3.5" aria-label="Selected" /> : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {footer}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ─── Triggers ────────────────────────────────────────────

/** Borderless property button (detail panel sidebar). */
export function PropertyButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(
        "h-8 w-full justify-start gap-2 px-2 text-[13px] font-normal text-foreground transition-colors duration-150",
        className,
      )}
      {...props}
    />
  );
}

/** Outlined chip (create dialog). */
export function PropertyChip({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="outline"
      size="xs"
      className={cn(
        "h-7 gap-1.5 rounded-md border-border/80 px-2 text-[12px] font-normal text-foreground shadow-none transition-colors duration-150",
        className,
      )}
      {...props}
    />
  );
}

// ─── Field pickers ───────────────────────────────────────

type PickerProps<T> = { value: T; onChange: (value: T) => void; children: React.ReactNode; align?: "start" | "end" };

export function StatusPicker({ value, onChange, children, align }: PickerProps<IssueStatus>) {
  return (
    <OptionPicker
      placeholder="Change status…"
      align={align}
      selected={[value]}
      onSelect={(next) => next !== value && onChange(next as IssueStatus)}
      options={STATUS_ORDER.map((status) => ({
        value: status,
        label: STATUS_LABELS[status],
        icon: <StatusIcon status={status} title="" />,
      }))}
    >
      {children}
    </OptionPicker>
  );
}

export function PriorityPicker({ value, onChange, children, align }: PickerProps<IssuePriority>) {
  return (
    <OptionPicker
      placeholder="Set priority…"
      align={align}
      selected={[value]}
      onSelect={(next) => next !== value && onChange(next as IssuePriority)}
      options={PRIORITY_ORDER.map((priority) => ({
        value: priority,
        label: PRIORITY_LABELS[priority],
        icon: <PriorityIcon priority={priority} title="" />,
      }))}
    >
      {children}
    </OptionPicker>
  );
}

const NONE = "__none__";

export function AssigneePicker({ value, onChange, children, align }: PickerProps<UserOption | null>) {
  const { options } = useIssueWorkspace();
  return (
    <OptionPicker
      placeholder="Assign to…"
      align={align}
      selected={[value?.id ?? NONE]}
      onSelect={(id) => {
        if (id === (value?.id ?? NONE)) return;
        onChange(options.users.find((user) => user.id === id) ?? null);
      }}
      options={[
        { value: NONE, label: "No assignee", icon: <UserAvatar user={null} className="size-4" /> },
        ...options.users.map((user) => ({
          value: user.id,
          label: user.name,
          keywords: user.githubLogin ? [user.githubLogin] : undefined,
          icon: <UserAvatar user={user} className="size-4" />,
        })),
      ]}
    >
      {children}
    </OptionPicker>
  );
}

export function LabelDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("size-2 shrink-0 rounded-full", className)}
      style={{ backgroundColor: color }}
    />
  );
}

export function LabelsPicker({ value, onChange, children, align }: PickerProps<LabelOption[]>) {
  const { options } = useIssueWorkspace();
  const selectedIds = value.map((label) => label.id);
  return (
    <OptionPicker
      multiple
      placeholder="Add labels…"
      emptyText={options.labels.length === 0 ? "No labels yet." : "No matching labels."}
      align={align}
      selected={selectedIds}
      onSelect={(id) => {
        const next = selectedIds.includes(id)
          ? value.filter((label) => label.id !== id)
          : [...value, ...options.labels.filter((label) => label.id === id)];
        onChange(next);
      }}
      options={options.labels.map((label) => ({
        value: label.id,
        label: label.name,
        icon: <LabelDot color={label.color} />,
      }))}
    >
      {children}
    </OptionPicker>
  );
}

export function EstimateIcon({ className }: { className?: string }) {
  return <TriangleIcon className={cn("size-3.5 text-muted-foreground", className)} aria-hidden="true" />;
}

export function formatEstimate(estimate: number) {
  return `${estimate} ${estimate === 1 ? "point" : "points"}`;
}

export function EstimatePicker({ value, onChange, children, align }: PickerProps<number | null>) {
  return (
    <OptionPicker
      placeholder="Set estimate…"
      align={align}
      selected={[value === null ? NONE : String(value)]}
      onSelect={(next) => {
        const estimate = next === NONE ? null : Number(next);
        if (estimate !== value) onChange(estimate);
      }}
      options={[
        { value: NONE, label: "No estimate", icon: <EstimateIcon /> },
        ...ESTIMATE_OPTIONS.map((estimate) => ({
          value: String(estimate),
          label: formatEstimate(estimate),
          icon: <EstimateIcon />,
        })),
      ]}
    >
      {children}
    </OptionPicker>
  );
}

export function CyclePicker({
  value,
  onChange,
  children,
  align,
}: PickerProps<Pick<CycleOption, "id" | "name"> | null>) {
  const { options } = useIssueWorkspace();
  return (
    <OptionPicker
      placeholder="Move to cycle…"
      emptyText={options.cycles.length === 0 ? "No cycles yet." : "No matching cycles."}
      align={align}
      selected={[value?.id ?? NONE]}
      onSelect={(id) => {
        if (id === (value?.id ?? NONE)) return;
        const cycle = options.cycles.find((option) => option.id === id);
        onChange(cycle ? { id: cycle.id, name: cycle.name } : null);
      }}
      options={[
        { value: NONE, label: "No cycle", icon: <IterationCwIcon className="text-muted-foreground" /> },
        ...options.cycles.map((cycle) => ({
          value: cycle.id,
          label: cycle.name,
          icon: <IterationCwIcon className="text-muted-foreground" />,
        })),
      ]}
    >
      {children}
    </OptionPicker>
  );
}

export function formatDueDate(value: string, pattern = "MMM d") {
  return format(parseISO(value), pattern);
}

export function DueDatePicker({ value, onChange, children, align = "start" }: PickerProps<string | null>) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseISO(value) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align={align} className="w-auto p-0" onClick={(event) => event.stopPropagation()}>
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            const next = date ? format(date, "yyyy-MM-dd") : null;
            if (next !== value) onChange(next);
            setOpen(false);
          }}
        />
        {value ? (
          <div className="border-t border-border/70 p-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-full text-[12px] text-muted-foreground"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              Clear due date
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
