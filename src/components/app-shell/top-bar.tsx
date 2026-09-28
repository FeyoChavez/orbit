"use client";

import { usePathname } from "next/navigation";

import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

import { findNavItem } from "./nav";
import { SearchTrigger } from "./search-trigger";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu, type ShellUser } from "./user-menu";

export function TopBar({ user }: { user: ShellUser }) {
  const pathname = usePathname();
  const current = findNavItem(pathname);

  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-3 border-b border-border/70 bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <SidebarTrigger className="size-8 text-muted-foreground hover:text-foreground" />
      <Separator orientation="vertical" className="data-[orientation=vertical]:h-4" />
      <h1 className="flex items-center gap-2 text-[13px] font-medium">
        {current ? <current.icon className="size-4 text-muted-foreground" aria-hidden="true" /> : null}
        {current?.title ?? "Orbit"}
      </h1>

      <div className="ml-auto flex flex-1 items-center justify-end gap-1.5">
        <div className="mr-1.5 hidden flex-1 justify-end md:flex">
          <SearchTrigger />
        </div>
        <ThemeToggle />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
