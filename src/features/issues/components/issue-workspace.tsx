"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

import type { Role } from "@/generated/prisma/enums";

import type { IssueStatus } from "../domain";
import type { IssueOptions } from "../types";
import { CreateIssueDialog } from "./create-issue-dialog";

export type Viewer = { id: string; role: Role | null };

type IssueWorkspaceValue = {
  options: IssueOptions;
  viewer: Viewer;
  openCreateIssue: (defaults?: { status?: IssueStatus }) => void;
};

const IssueWorkspaceContext = createContext<IssueWorkspaceValue | null>(null);

export function useIssueWorkspace() {
  const context = useContext(IssueWorkspaceContext);
  if (!context) throw new Error("useIssueWorkspace must be used within IssueWorkspaceProvider");
  return context;
}

/**
 * Picker choices, the signed-in viewer and the create-issue dialog, available anywhere in the
 * authenticated app (the command palette and shortcuts will open the dialog from here too).
 */
export function IssueWorkspaceProvider({
  options,
  viewer,
  children,
}: {
  options: IssueOptions;
  viewer: Viewer;
  children: React.ReactNode;
}) {
  const [createState, setCreateState] = useState<{ open: boolean; status?: IssueStatus; key: number }>({
    open: false,
    key: 0,
  });

  const openCreateIssue = useCallback((defaults?: { status?: IssueStatus }) => {
    // A new key remounts the form, so every open starts clean.
    setCreateState((current) => ({ open: true, status: defaults?.status, key: current.key + 1 }));
  }, []);

  const value = useMemo(() => ({ options, viewer, openCreateIssue }), [options, viewer, openCreateIssue]);

  return (
    <IssueWorkspaceContext.Provider value={value}>
      {children}
      <CreateIssueDialog
        key={createState.key}
        open={createState.open}
        defaultStatus={createState.status}
        onOpenChange={(open) => setCreateState((current) => ({ ...current, open }))}
      />
    </IssueWorkspaceContext.Provider>
  );
}
