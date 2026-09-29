"use server";

import { revalidatePath } from "next/cache";

import { actionError, ok, type ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";

import { addCommentSchema, type AddCommentInput } from "./schemas";
import { addComment } from "./service";

export async function addCommentAction(input: AddCommentInput): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const { issueId, body } = addCommentSchema.parse(input);
    await addComment(user.id, issueId, body);
    revalidatePath("/issues");
    return ok();
  } catch (error) {
    return actionError("comments.add", error);
  }
}
