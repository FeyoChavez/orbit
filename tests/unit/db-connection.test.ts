import { X509Certificate } from "node:crypto";

import { describe, expect, it } from "vitest";

import { pgConnectionConfig, SUPABASE_ROOT_CA_2021 } from "@/lib/db-connection";

const POOLER_URL =
  "postgresql://postgres.ref:secret@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=disable";

describe("pgConnectionConfig", () => {
  it("always verifies TLS against the Supabase root CA for remote hosts", () => {
    const config = pgConnectionConfig(POOLER_URL);
    expect(config.ssl).toEqual({ ca: SUPABASE_ROOT_CA_2021, rejectUnauthorized: true });
  });

  it("strips URL params that would override or confuse the TLS settings", () => {
    const url = new URL(pgConnectionConfig(POOLER_URL).connectionString);
    expect(url.searchParams.has("sslmode")).toBe(false);
    expect(url.searchParams.has("pgbouncer")).toBe(false);
    expect(url.hostname).toBe("aws-0-us-east-1.pooler.supabase.com");
    expect(url.port).toBe("6543");
    expect(url.password).toBe("secret");
  });

  it("keeps unrelated params", () => {
    const url = new URL(pgConnectionConfig(`${POOLER_URL}&application_name=orbit`).connectionString);
    expect(url.searchParams.get("application_name")).toBe("orbit");
  });

  it("uses plain TCP only for a local database", () => {
    expect(pgConnectionConfig("postgresql://u:p@localhost:5432/db").ssl).toBe(false);
    expect(pgConnectionConfig("postgresql://u:p@127.0.0.1:5432/db").ssl).toBe(false);
  });
});

describe("SUPABASE_ROOT_CA_2021", () => {
  it("is the published Supabase Root 2021 CA", () => {
    const cert = new X509Certificate(SUPABASE_ROOT_CA_2021);
    expect(cert.subject).toContain("CN=Supabase Root 2021 CA");
    expect(cert.fingerprint256).toBe(
      "80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA",
    );
    expect(cert.ca).toBe(true);
  });
});
