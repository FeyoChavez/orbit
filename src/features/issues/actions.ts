"use server";

import { revalidatePath } from "next/cache";

import { actionError, ok, type ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";

import type { IssueStatus } from "./domain";
import {
  createIssueSchema,
  deleteIssueSchema,
  getIssueStatusSchema,
  searchIssuesSchema,
  updateIssueSchema,
  type CreateIssueInput,
  type IssuePatchInput,
} from "./schemas";
import { createIssue, deleteIssue, getIssueStatus, searchIssues, updateIssue } from "./service";
import type { IssueSearchResult } from "./types";

function revalidateIssueViews() {
  revalidatePath("/issues");
  revalidatePath("/board");
}

export async function createIssueAction(input: CreateIssueInput): Promise<ActionResult<{ identifier: string }>> {
  const user = await requireUser();
  try {
    const issue = await createIssue(user.id, createIssueSchema.parse(input));
    revalidateIssueViews();
    return ok({ identifier: issue.identifier });
  } catch (error) {
    return actionError("issues.create", error);
  }
}

export async function updateIssueAction(input: { id: string; patch: IssuePatchInput }): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const { id, patch } = updateIssueSchema.parse(input);
    await updateIssue(user.id, id, patch);
    revalidateIssueViews();
    return ok();
  } catch (error) {
    return actionError("issues.update", error);
  }
}

export async function searchIssuesAction(input: { q: string }): Promise<ActionResult<IssueSearchResult[]>> {
  await requireUser();
  try {
    const { q } = searchIssuesSchema.parse(input);
    return ok(await searchIssues(q));
  } catch (error) {
    return actionError("issues.search", error);
  }
}

export async function getIssueStatusAction(
  input: { identifier: string },
): Promise<ActionResult<{ id: string; status: IssueStatus } | null>> {
  await requireUser();
  try {
    const { identifier } = getIssueStatusSchema.parse(input);
    return ok(await getIssueStatus(identifier));
  } catch (error) {
    return actionError("issues.getStatus", error);
  }
}

export async function deleteIssueAction(input: { id: string }): Promise<ActionResult> {
  const user = await requireUser();
  if (user.role !== "ADMIN") return { ok: false, error: "Only admins can delete issues." };
  try {
    const { id } = deleteIssueSchema.parse(input);
    await deleteIssue(id);
    revalidateIssueViews();
    return ok();
  } catch (error) {
    return actionError("issues.delete", error);
  }
}
