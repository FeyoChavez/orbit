// Zod schema for every environment variable Orbit reads.
// Kept free of `server-only` so it can be unit tested; the app imports `env` from ./env.
import { z } from "zod";

import { parseAllowlist } from "./allowlist";

const postgresUrl = z
  .string()
  .min(1)
  .refine((value) => /^postgres(ql)?:\/\//.test(value), "must be a postgres:// or postgresql:// URL");

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Supabase: pooled (Supavisor, port 6543) for the app, direct (5432) for migrations.
  DATABASE_URL: postgresUrl,
  DIRECT_URL: postgresUrl,

  // Auth.js
  AUTH_SECRET: z.string().min(32, "generate one with `npx auth secret`"),
  AUTH_GITHUB_ID: z.string().min(1),
  AUTH_GITHUB_SECRET: z.string().min(1),
  AUTH_URL: z.url().optional(),

  ALLOWED_GITHUB_USERS: z
    .string()
    .transform(parseAllowlist)
    .pipe(z.array(z.string()).min(1, "list at least one GitHub username")),

  // GitHub webhook HMAC secret (X-Hub-Signature-256).
  GITHUB_WEBHOOK_SECRET: z.string().min(16),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${problems}\nSee .env.example.`);
  }
  return result.data;
}
