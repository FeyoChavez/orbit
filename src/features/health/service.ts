import "server-only";

import { db } from "@/lib/db";

export type HealthReport = {
  status: "ok" | "degraded";
  checks: { database: "ok" | "error" };
  timestamp: string;
};

const DATABASE_TIMEOUT_MS = 3_000;

async function checkDatabase(): Promise<"ok" | "error"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("database check timed out")), DATABASE_TIMEOUT_MS);
      }),
    ]);
    return "ok";
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "health.database_check_failed",
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    return "error";
  } finally {
    clearTimeout(timer);
  }
}

export async function getHealth(): Promise<HealthReport> {
  const database = await checkDatabase();
  return {
    status: database === "ok" ? "ok" : "degraded",
    checks: { database },
    timestamp: new Date().toISOString(),
  };
}
