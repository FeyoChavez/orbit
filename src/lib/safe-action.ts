import type { ActionResult } from "@/lib/action-result";

/**
 * Calls a Server Action from the client and turns a thrown failure (network error, deploy skew,
 * server crash) into an ordinary `{ ok: false }` result, so callers always toast and roll back.
 */
export async function safeAction<T>(call: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await call();
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}
