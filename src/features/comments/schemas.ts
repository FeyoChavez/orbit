import { z } from "zod";

export const addCommentSchema = z.object({
  issueId: z.string().trim().min(1).max(64),
  body: z
    .string()
    .trim()
    .min(1, "Write something first")
    .max(10_000, "Keep comments under 10,000 characters"),
});

export type AddCommentInput = z.input<typeof addCommentSchema>;
