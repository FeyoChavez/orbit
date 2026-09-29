"use client";

import { SearchIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Kbd } from "@/components/ui/kbd";

import { useCommandMenu } from "./command-menu";

function subscribe() {
  return () => {};
}

function isApplePlatform() {
  return /mac|iphone|ipad/i.test(navigator.userAgent);
}

export function SearchTrigger() {
  const { open } = useCommandMenu();
  // null on the server: the shortcut hint renders only once we know the platform.
  const isMac = useSyncExternalStore(subscribe, isApplePlatform, () => null);

  return (
    <button
      type="button"
      onClick={open}
      aria-label="Search or jump to (Command K)"
      className="group flex h-8 w-full max-w-[280px] items-center gap-2 rounded-md border border-border/80 bg-muted/40 px-2.5 text-[13px] text-muted-foreground transition-colors duration-150 hover:border-border hover:bg-muted/70 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <SearchIcon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">Search or jump to…</span>
      {isMac === null ? null : (
        <Kbd className="ml-auto bg-background font-mono text-[11px] shadow-xs">
          {isMac ? "⌘" : "Ctrl"} K
        </Kbd>
      )}
    </button>
  );
}
