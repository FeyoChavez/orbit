import "server-only";

import { z } from "zod";

import { CycleDomainError } from "@/features/cycles/errors";
import { IssueDomainError } from "@/features/issues/errors";

/** What every Server Action returns: the client shows `error` in a toast and rolls back. */
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };

export function ok(): { ok: true; data: undefined };
export function ok<T>(data: T): { ok: true; data: T };
export function ok<T>(data?: T) {
  return { ok: true as const, data };
}

/** Maps a thrown error to a user-safe message; unexpected errors are logged, never leaked. */
export function actionError(action: string, error: unknown): { ok: false; error: string } {
  if (error instanceof z.ZodError) {
    return { ok: false, error: error.issues[0]?.message ?? "Invalid input." };
  }
  if (error instanceof IssueDomainError || error instanceof CycleDomainError) return { ok: false, error: error.message };

  console.error(
    JSON.stringify({
      level: "error",
      msg: "action.failed",
      action,
      error: error instanceof Error ? error.message : String(error),
    }),
  );
  return { ok: false, error: "Something went wrong. Please try again." };
}
