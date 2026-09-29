"use client";

import { useSyncExternalStore } from "react";

function subscribe() {
  return () => {};
}

/** "⌘" on Apple platforms, "Ctrl" elsewhere; "Ctrl" during SSR. */
export function useModKey() {
  return useSyncExternalStore(
    subscribe,
    () => (/mac|iphone|ipad/i.test(navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "Ctrl",
  );
}
