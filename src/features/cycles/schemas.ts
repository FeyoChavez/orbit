import { z } from "zod";

import { dateOnly } from "@/features/issues/schemas";

export const createCycleSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(80, "Keep the name under 80 characters"),
    startsAt: dateOnly,
    endsAt: dateOnly,
  })
  .refine((cycle) => cycle.endsAt >= cycle.startsAt, {
    message: "The end date can't be before the start date",
    path: ["endsAt"],
  });

export type CreateCycleInput = z.input<typeof createCycleSchema>;
export type CreateCycleData = z.output<typeof createCycleSchema>;

export const cycleIdSchema = z.string().trim().min(1).max(64);
