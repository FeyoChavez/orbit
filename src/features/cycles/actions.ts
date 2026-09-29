"use server";

import { revalidatePath } from "next/cache";

import { actionError, ok, type ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";

import { createCycleSchema, type CreateCycleInput } from "./schemas";
import { createCycle } from "./service";

export async function createCycleAction(input: CreateCycleInput): Promise<ActionResult<{ id: string; name: string }>> {
  const user = await requireUser();
  if (user.role !== "ADMIN") return { ok: false, error: "Only admins can create cycles." };
  try {
    const cycle = await createCycle(createCycleSchema.parse(input));
    // The layout loads the cycle picker options for every view; /cycles and /insights show cycles.
    revalidatePath("/", "layout");
    return ok({ id: cycle.id, name: cycle.name });
  } catch (error) {
    return actionError("cycles.create", error);
  }
}
