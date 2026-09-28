import { cookies } from "next/headers";

import { AppSidebar } from "@/components/app-shell/app-sidebar";
import { CommandMenuProvider } from "@/components/app-shell/command-menu";
import { TopBar } from "@/components/app-shell/top-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Redirect for UX. Every page and action still calls requireUser() itself,
  // because layouts do not re-render on client-side navigation.
  const user = await requireUser();
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <CommandMenuProvider>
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
    </SidebarProvider>
  );
}
