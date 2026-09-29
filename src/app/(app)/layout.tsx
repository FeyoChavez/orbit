import { cookies } from "next/headers";

import { AppSidebar } from "@/components/app-shell/app-sidebar";
import { CommandMenuProvider } from "@/components/app-shell/command-menu";
import { KeyboardShortcuts } from "@/components/app-shell/keyboard-shortcuts";
import { TopBar } from "@/components/app-shell/top-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { CreateCycleProvider } from "@/features/cycles/components/create-cycle-dialog";
import { IssueMutationsProvider } from "@/features/issues/components/issue-mutations";
import { IssueWorkspaceProvider } from "@/features/issues/components/issue-workspace";
import { getIssueOptions } from "@/features/issues/service";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Redirect for UX. Every page and action still calls requireUser() itself,
  // because layouts do not re-render on client-side navigation.
  const user = await requireUser();
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  const issueOptions = await getIssueOptions();

  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      {/* Picker options and the create-issue dialog, shared by every view. Outermost so the
          command palette and keyboard shortcuts (both nested inside it) can open the dialog too. */}
      <IssueWorkspaceProvider options={issueOptions} viewer={{ id: user.id, role: user.role ?? null }}>
        {/* Optimistic issue edits, shared by every view and the command palette's status changes
            — one instance at this level instead of a separate one per view. */}
        <IssueMutationsProvider>
          {/* The create-cycle dialog (admins), opened from the Cycles page and the command palette. */}
          <CreateCycleProvider>
            <CommandMenuProvider>
              <KeyboardShortcuts />
              <AppSidebar />
              <SidebarInset className="min-w-0">
                <TopBar
                  user={{
                    name: user.name ?? null,
                    email: user.email ?? null,
                    image: user.image ?? null,
                    githubLogin: user.githubLogin ?? null,
                    role: user.role ?? null,
                  }}
                />
                <div className="flex flex-1 flex-col">{children}</div>
              </SidebarInset>
            </CommandMenuProvider>
          </CreateCycleProvider>
        </IssueMutationsProvider>
      </IssueWorkspaceProvider>
    </SidebarProvider>
  );
}
