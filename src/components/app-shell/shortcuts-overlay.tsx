"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["C"], label: "Create issue" },
  { keys: ["/"], label: "Focus search" },
  { keys: ["G", "L"], label: "Go to list" },
  { keys: ["G", "B"], label: "Go to board" },
  { keys: ["G", "C"], label: "Go to cycles" },
  { keys: ["Esc"], label: "Close panel" },
  { keys: ["?"], label: "Show this overlay" },
];

/** `?` overlay (FR-13): a static reference for the shortcuts KeyboardShortcuts implements. */
export function ShortcutsOverlay({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Available anywhere in Orbit.</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-2.5">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.label} className="flex items-center justify-between text-[13px]">
              <span className="text-foreground">{shortcut.label}</span>
              <KbdGroup>
                {shortcut.keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </KbdGroup>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
