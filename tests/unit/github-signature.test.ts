import { describe, expect, it } from "vitest";

import { signPayload, verifySignature } from "@/features/github/signature";

// The test vector from GitHub's "Validating webhook deliveries" docs.
const SECRET = "It's a Secret to Everybody";
const PAYLOAD = "Hello, World!";
const SIGNATURE = "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17";

describe("verifySignature", () => {
  it("matches GitHub's documented test vector", () => {
    expect(signPayload(SECRET, PAYLOAD)).toBe(SIGNATURE);
    expect(verifySignature(SECRET, PAYLOAD, SIGNATURE)).toBe(true);
  });

  it("hashes raw bytes the same as the equivalent UTF-8 string", () => {
    expect(verifySignature(SECRET, Buffer.from(PAYLOAD, "utf8"), SIGNATURE)).toBe(true);
  });

  it("rejects a tampered body", () => {
    expect(verifySignature(SECRET, "Hello, World?", SIGNATURE)).toBe(false);
  });

  it("rejects the wrong secret", () => {
    expect(verifySignature("another secret value", PAYLOAD, SIGNATURE)).toBe(false);
  });

  it("rejects a missing or empty header", () => {
    expect(verifySignature(SECRET, PAYLOAD, null)).toBe(false);
    expect(verifySignature(SECRET, PAYLOAD, "")).toBe(false);
  });

  it("rejects other algorithms and a bare digest", () => {
    expect(verifySignature(SECRET, PAYLOAD, SIGNATURE.replace("sha256=", "sha1="))).toBe(false);
    expect(verifySignature(SECRET, PAYLOAD, SIGNATURE.slice("sha256=".length))).toBe(false);
  });

  it("rejects a digest of the wrong length without throwing", () => {
    expect(verifySignature(SECRET, PAYLOAD, SIGNATURE.slice(0, -2))).toBe(false);
    expect(verifySignature(SECRET, PAYLOAD, `${SIGNATURE}00`)).toBe(false);
  });

  it("is case-sensitive about the hex digest, like GitHub's lowercase output", () => {
    expect(verifySignature(SECRET, PAYLOAD, `sha256=${SIGNATURE.slice(7).toUpperCase()}`)).toBe(false);
  });
});
