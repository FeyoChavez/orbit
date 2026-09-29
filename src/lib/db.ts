import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { pgConnectionConfig } from "@/lib/db-connection";
import { env } from "@/lib/env";

// One client per server instance; reused across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  // DATABASE_URL is the Supavisor transaction pooler. node-postgres sends unnamed
  // prepared statements, which are safe with transaction-mode pooling.
  // TLS is verified against the Supabase root CA (see db-connection.ts).
  const adapter = new PrismaPg(pgConnectionConfig(env.DATABASE_URL));
  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") globalForPrisma.prisma = db;
