// Prisma CLI config (migrate, generate, studio).
// This is the one place outside src/lib/env.ts that reads env vars: it runs in the CLI,
// where the server-only env module cannot be imported.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // FR-18. Resets the domain data; see the header of prisma/seed.ts.
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations need a direct (session) connection, not the transaction pooler.
    // Fallback keeps `prisma generate` working in CI where no database exists.
    url: process.env.DIRECT_URL ?? "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
