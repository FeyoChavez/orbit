"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

import { NAV_ITEMS } from "./nav";

type CommandMenuContextValue = { open: () => void };

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null);

export function useCommandMenu() {
  const context = useContext(CommandMenuContext);
  if (!context) throw new Error("useCommandMenu must be used within CommandMenuProvider");
  return context;
}

/**
 * Cmd/Ctrl+K palette. Foundation scope: navigation only.
 * Issue search, create issue and status changes arrive with the command palette feature.
 */
export function CommandMenuProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setIsOpen((current) => !current);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const run = useCallback((action: () => void) => {
    setIsOpen(false);
    action();
  }, []);

  const value = useMemo(() => ({ open: () => setIsOpen(true) }), []);

  return (
    <CommandMenuContext.Provider value={value}>
      {children}
      <CommandDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Command menu"
        description="Search for a page or command"
        showCloseButton={false}
        className="top-[20%] translate-y-0 sm:max-w-[560px]"
      >
        <CommandInput placeholder="Type a command or search…" className="text-[14px]" />
        <CommandList>
          <CommandEmpty className="py-8 text-center text-[13px] text-muted-foreground">
            No results.
          </CommandEmpty>
          <CommandGroup heading="Navigation">
            {NAV_ITEMS.map((item) => (
              <CommandItem
                key={item.href}
                value={`Go to ${item.title}`}
                onSelect={() => run(() => router.push(item.href))}
                className="gap-3 text-[13px]"
              >
                <item.icon className="text-muted-foreground" aria-hidden="true" />
                Go to {item.title}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </CommandMenuContext.Provider>
  );
}
