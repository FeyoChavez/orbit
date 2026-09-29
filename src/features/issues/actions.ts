"use server";

import { revalidatePath } from "next/cache";

import { actionError, ok, type ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";

import {
  createIssueSchema,
  deleteIssueSchema,
  getIssueSummarySchema,
  searchIssuesSchema,
  updateIssueSchema,
  type CreateIssueInput,
  type IssuePatchInput,
} from "./schemas";
import { createIssue, deleteIssue, getIssueSummary, searchIssues, updateIssue } from "./service";
import type { IssueSearchResult, IssueSummary } from "./types";

/** Every view that shows issue data, including cycle progress (FR-11) and insights (FR-16). */
function revalidateIssueViews() {
  revalidatePath("/issues");
  revalidatePath("/board");
  revalidatePath("/cycles", "layout");
  revalidatePath("/insights");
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

export async function getIssueSummaryAction(input: { identifier: string }): Promise<ActionResult<IssueSummary | null>> {
  await requireUser();
  try {
    const { identifier } = getIssueSummarySchema.parse(input);
    return ok(await getIssueSummary(identifier));
  } catch (error) {
    return actionError("issues.getSummary", error);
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
