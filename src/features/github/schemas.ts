import { z } from "zod";

// Only the fields FR-15 reads from a `pull_request` webhook payload. Unknown keys are dropped.
export const pullRequestEventSchema = z.object({
  action: z.string().min(1).max(64),
  pull_request: z.object({
    number: z.number().int().positive(),
    title: z.string().max(1_024),
    body: z.string().max(262_144).nullable(),
    html_url: z.url({ protocol: /^https$/ }),
    draft: z.boolean().default(false),
    merged: z.boolean().nullable().default(false),
    head: z.object({ ref: z.string().max(255) }),
  }),
  repository: z.object({ full_name: z.string().min(3).max(255) }),
});

export type PullRequestEvent = z.infer<typeof pullRequestEventSchema>;

/** Just the action, read first so ignored actions never go through full validation. */
export const pullRequestActionSchema = z.object({ action: z.string().min(1).max(64) });

export const deliveryHeadersSchema = z.object({
  deliveryId: z.string().min(1).max(64),
  event: z.string().min(1).max(64),
});
