import { z } from "zod";

import { IDENTIFIER_PATTERN, IssuePriority, IssueStatus } from "./domain";

const id = z.string().trim().min(1).max(64);

// Round-trips through Date so impossible days ("2026-02-31") are rejected instead of rolling over.
export const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Invalid date");

const title = z.string().trim().min(1, "Title is required").max(255, "Keep the title under 255 characters");

// Empty descriptions are stored as null.
const description = z
  .string()
  .max(50_000, "Description is too long")
  .transform((value) => (value.trim() === "" ? null : value))
  .nullable();

const estimate = z.number().int().min(0).max(100).nullable();

export const createIssueSchema = z.object({
  title,
  description: description.default(null),
  status: z.enum(IssueStatus).default("BACKLOG"),
  priority: z.enum(IssuePriority).default("NO_PRIORITY"),
  assigneeId: id.nullable().default(null),
  labelIds: z.array(id).max(20).default([]),
  estimate: estimate.default(null),
  cycleId: id.nullable().default(null),
  dueDate: dateOnly.nullable().default(null),
});

export type CreateIssueInput = z.input<typeof createIssueSchema>;
export type CreateIssueData = z.output<typeof createIssueSchema>;

export const issuePatchSchema = z
  .object({
    title,
    description,
    status: z.enum(IssueStatus),
    priority: z.enum(IssuePriority),
    assigneeId: id.nullable(),
    labelIds: z.array(id).max(20),
    estimate,
    cycleId: id.nullable(),
    dueDate: dateOnly.nullable(),
    sortOrder: z.number().finite(),
  })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "Nothing to update");

export type IssuePatchInput = z.input<typeof issuePatchSchema>;
export type IssuePatch = z.output<typeof issuePatchSchema>;

export const updateIssueSchema = z.object({ id, patch: issuePatchSchema });

export const deleteIssueSchema = z.object({ id });

export const searchIssuesSchema = z.object({ q: z.string().trim().min(1).max(200) });

export const getIssueSummarySchema = z.object({ identifier: z.string().regex(IDENTIFIER_PATTERN) });
