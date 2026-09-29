"use client";

import { createContext, startTransition, useCallback, useContext, useMemo, useOptimistic } from "react";
import { toast } from "sonner";

import { safeAction } from "@/lib/safe-action";

import { updateIssueAction } from "../actions";
import type { IssuePatchInput } from "../schemas";
import type { CycleOption, IssueDetail, LabelOption, UserOption } from "../types";

/** A field change in display form (objects, not ids), so the UI can render it before the server answers. */
export type IssueFieldUpdate = Partial<{
  title: string;
  description: string | null;
  status: IssueDetail["status"];
  priority: IssueDetail["priority"];
  estimate: number | null;
  sortOrder: number;
  dueDate: string | null;
  assignee: UserOption | null;
  cycle: Pick<CycleOption, "id" | "name"> | null;
  labels: LabelOption[];
}>;

type PendingUpdate = { issueId: string; fields: IssueFieldUpdate };

type IssueMutationsValue = {
  applyPending: <T extends { id: string }>(issue: T) => T;
  updateIssue: (issueId: string, fields: IssueFieldUpdate) => void;
};

const IssueMutationsContext = createContext<IssueMutationsValue | null>(null);

export function useIssueMutations() {
  const context = useContext(IssueMutationsContext);
  if (!context) throw new Error("useIssueMutations must be used within IssueMutationsProvider");
  return context;
}

function toPatchInput({ assignee, cycle, labels, ...scalars }: IssueFieldUpdate): IssuePatchInput {
  return {
    ...scalars,
    ...(assignee !== undefined && { assigneeId: assignee?.id ?? null }),
    ...(cycle !== undefined && { cycleId: cycle?.id ?? null }),
    ...(labels !== undefined && { labelIds: labels.map((label) => label.id) }),
  };
}

/**
 * Optimistic issue edits. Each update renders immediately; the Server Action revalidates the page
 * in the same transition, so on success the server data takes over seamlessly. On failure the
 * optimistic layer is dropped when the transition ends (automatic rollback) and a toast explains why.
 */
export function IssueMutationsProvider({ children }: { children: React.ReactNode }) {
  const [pending, addPending] = useOptimistic<PendingUpdate[], PendingUpdate>([], (state, update) => [
    ...state,
    update,
  ]);

  const updateIssue = useCallback(
    (issueId: string, fields: IssueFieldUpdate) => {
      startTransition(async () => {
        addPending({ issueId, fields });
        const result = await safeAction(() => updateIssueAction({ id: issueId, patch: toPatchInput(fields) }));
        if (!result.ok) toast.error("Couldn't update the issue", { description: result.error });
      });
    },
    [addPending],
  );

  const applyPending = useCallback(
    <T extends { id: string }>(issue: T): T =>
      pending.reduce<T>((current, update) => (update.issueId === issue.id ? { ...current, ...update.fields } : current), issue),
    [pending],
  );

  const value = useMemo(() => ({ applyPending, updateIssue }), [applyPending, updateIssue]);
  return <IssueMutationsContext.Provider value={value}>{children}</IssueMutationsContext.Provider>;
}
