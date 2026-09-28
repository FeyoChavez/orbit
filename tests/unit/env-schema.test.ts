import { describe, expect, it } from "vitest";

import { parseEnv } from "@/lib/env-schema";

const validEnv = {
  DATABASE_URL: "postgresql://user:pass@pooler.example.com:6543/postgres?pgbouncer=true",
  DIRECT_URL: "postgresql://user:pass@db.example.com:5432/postgres",
  AUTH_SECRET: "x".repeat(32),
  AUTH_GITHUB_ID: "github-client-id",
  AUTH_GITHUB_SECRET: "github-client-secret",
  ALLOWED_GITHUB_USERS: "Alice, @bob",
  GITHUB_WEBHOOK_SECRET: "w".repeat(16),
};

describe("parseEnv", () => {
  it("parses a valid environment", () => {
    const env = parseEnv(validEnv);
    expect(env.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(env.NODE_ENV).toBe("development");
  });

  it("turns ALLOWED_GITHUB_USERS into a normalized list", () => {
    expect(parseEnv(validEnv).ALLOWED_GITHUB_USERS).toEqual(["alice", "bob"]);
  });

  it("names every missing variable in the error", () => {
    expect(() => parseEnv({})).toThrowError(/DATABASE_URL[\s\S]*AUTH_SECRET[\s\S]*GITHUB_WEBHOOK_SECRET/);
  });

  it("rejects a non-postgres database URL", () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: "mysql://localhost/db" })).toThrowError(/DATABASE_URL/);
  });

  it("rejects a short AUTH_SECRET", () => {
    expect(() => parseEnv({ ...validEnv, AUTH_SECRET: "too-short" })).toThrowError(/AUTH_SECRET/);
  });

  it("rejects an allowlist with no usernames", () => {
    expect(() => parseEnv({ ...validEnv, ALLOWED_GITHUB_USERS: " , " })).toThrowError(/ALLOWED_GITHUB_USERS/);
  });

  it("accepts an optional AUTH_URL only when it is a URL", () => {
    expect(parseEnv({ ...validEnv, AUTH_URL: "https://orbit.example.com" }).AUTH_URL).toBe(
      "https://orbit.example.com",
    );
    expect(() => parseEnv({ ...validEnv, AUTH_URL: "not a url" })).toThrowError(/AUTH_URL/);
  });
});
