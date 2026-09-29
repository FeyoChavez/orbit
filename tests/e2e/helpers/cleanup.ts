// Test-only cleanup: E2E runs against the same database the app shows, so every issue a test
// creates is deleted afterwards. Comments, labels, activity and PR links cascade with the issue.
// Plain `pg` for the same reason as ./session.ts (Playwright loads tests as CommonJS).
import "dotenv/config";

import { Client } from "pg";

import { pgConnectionConfig } from "../../../src/lib/db-connection";

export async function deleteIssuesByTitle(titles: string[]) {
  if (titles.length === 0) return;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required for E2E tests");

  const db = new Client(pgConnectionConfig(connectionString));
  await db.connect();
  try {
    await db.query("delete from issues where title = any($1::text[])", [titles]);
  } finally {
    await db.end();
  }
}
