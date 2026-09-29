"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useIssueWorkspace } from "@/features/issues/components/issue-workspace";
import { CHORD_DESTINATIONS, CHORD_WINDOW_MS, isTypingTarget } from "@/lib/keyboard";

import { useCommandMenu } from "./command-menu";
import { ShortcutsOverlay } from "./shortcuts-overlay";

/**
 * Global single-key and chord shortcuts (FR-13). Escape is deliberately not handled here — every
 * panel (Sheet, Dialog, Popover) already closes on Escape via Radix, and a second global handler
 * would only risk double-firing. Must render inside IssueWorkspaceProvider and CommandMenuProvider.
 */
export function KeyboardShortcuts() {
  const router = useRouter();
  const { openCreateIssue } = useIssueWorkspace();
  const { open: openPalette } = useCommandMenu();
  const [overlayOpen, setOverlayOpen] = useState(false);
  const pendingG = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // A held key auto-repeats; without this, holding "g" immediately cancels its own pending
      // chord (arm, then re-arm-as-cancel on the very next repeat) instead of waiting for a
      // real second key.
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const typing = isTypingTarget(event.target);

      if (pendingG.current) {
        clearTimeout(pendingG.current);
        pendingG.current = null;
        const destination = !typing ? CHORD_DESTINATIONS[event.key.toLowerCase()] : undefined;
        if (destination) {
          event.preventDefault();
          router.push(destination);
        }
        return;
      }

      if (typing) return;

      switch (event.key.toLowerCase()) {
        case "c":
          event.preventDefault();
          openCreateIssue();
          break;
        case "/": {
          event.preventDefault();
          const search = document.getElementById("issues-search");
          if (search instanceof HTMLInputElement) search.focus();
          else openPalette();
          break;
        }
        case "g":
          pendingG.current = setTimeout(() => {
            pendingG.current = null;
          }, CHORD_WINDOW_MS);
          break;
        case "?":
          event.preventDefault();
          setOverlayOpen(true);
          break;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (pendingG.current) clearTimeout(pendingG.current);
    };
  }, [router, openCreateIssue, openPalette]);

  return <ShortcutsOverlay open={overlayOpen} onOpenChange={setOverlayOpen} />;
}
