// Test-only session helper: creates a database session for a dedicated test user
// and sets the Auth.js session cookie, so E2E tests skip the GitHub OAuth round trip.
// This is not an HTTP route and ships nothing to production.
//
// It uses plain `pg` because Playwright loads tests as CommonJS and the generated
// Prisma client is ESM-only.
import "dotenv/config";

import { randomBytes, randomUUID } from "node:crypto";

import type { BrowserContext } from "@playwright/test";
import { Client } from "pg";

import { pgConnectionConfig } from "../../../src/lib/db-connection";

/** Must also be listed in ALLOWED_GITHUB_USERS in your local .env. */
export const E2E_GITHUB_LOGIN = "orbit-e2e-bot";

const SESSION_COOKIE = "authjs.session-token"; // name used over http://localhost
const SESSION_TTL_MS = 60 * 60 * 1000;

export async function signInAsTestUser(context: BrowserContext, baseURL: string) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required for E2E tests");

  const db = new Client(pgConnectionConfig(connectionString));
  await db.connect();
  try {
    const { rows } = await db.query<{ id: string }>(
      `insert into users (id, github_login, name, first_name, last_name, email, updated_at)
       values ($1, $2, 'Orbit Test Bot', 'Orbit', 'Test Bot', 'e2e-bot@orbit.test', now())
       on conflict (github_login) do update set updated_at = now()
       returning id`,
      [randomUUID(), E2E_GITHUB_LOGIN],
    );
    const userId = rows[0].id;

    const sessionToken = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + SESSION_TTL_MS);
    await db.query(
      `insert into sessions (session_token, user_id, expires, updated_at) values ($1, $2, $3, now())`,
      [sessionToken, userId, expires],
    );

    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: sessionToken,
        url: baseURL,
        httpOnly: true,
        sameSite: "Lax",
        expires: Math.floor(expires.getTime() / 1000),
      },
    ]);
    return { userId };
  } finally {
    await db.end();
  }
}
