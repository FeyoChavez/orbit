// Pure keyboard-shortcut helpers (FR-13), kept free of the DOM event/React so they unit test
// without a browser.

/** True while focus is on something that should keep single-key shortcuts from firing. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

/** `g` then this key, within `CHORD_WINDOW_MS`, navigates to this path. */
export const CHORD_DESTINATIONS: Record<string, string> = {
  l: "/issues",
  b: "/board",
  c: "/cycles",
};

export const CHORD_WINDOW_MS = 1_000;
