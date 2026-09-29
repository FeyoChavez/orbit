"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { OrbitLogo } from "@/components/icons";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

import { findNavItem, NAV_ITEMS } from "./nav";

export function AppSidebar() {
  const pathname = usePathname();
  const active = findNavItem(pathname);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-12 justify-center border-b border-sidebar-border px-2 py-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="sm" className="h-8 gap-2.5 hover:bg-transparent active:bg-transparent">
              <Link href="/issues" aria-label="Orbit home">
                <span className="flex size-5 shrink-0 items-center justify-center">
                  <OrbitLogo className="size-[18px]" />
                </span>
                <span className="text-[13px] font-semibold tracking-tight text-sidebar-accent-foreground">
                  Orbit
                </span>
                <span className="ml-auto rounded border border-sidebar-border px-1.5 py-px font-mono text-[10px] text-muted-foreground">
                  ENG
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] font-medium tracking-wide text-muted-foreground/80">
            Workspace
          </SidebarGroupLabel>
          <SidebarMenu className="gap-0.5">
            {NAV_ITEMS.map((item) => {
              const isActive = active?.href === item.href;
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive}
                    tooltip={item.title}
                    className="h-8 text-[13px] text-sidebar-foreground transition-colors duration-150 data-[active=true]:font-medium data-[active=true]:[&>svg]:text-sidebar-primary"
                  >
                    <Link href={item.href} aria-current={isActive ? "page" : undefined}>
                      <item.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}
