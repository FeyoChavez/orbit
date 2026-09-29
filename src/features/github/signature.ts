// GitHub webhook signature check (X-Hub-Signature-256). Pure and synchronous so it is unit tested
// directly; the route handler calls it on the raw body before anything is parsed.
import { createHmac, timingSafeEqual } from "node:crypto";

const PREFIX = "sha256=";

/** `rawBody` is the exact bytes GitHub sent; strings are hashed as UTF-8. */
export function signPayload(secret: string, rawBody: string | Buffer): string {
  return PREFIX + createHmac("sha256", secret).update(rawBody).digest("hex");
}

/**
 * True only when `header` is exactly `sha256=<hex HMAC of rawBody>`. The comparison is
 * constant-time; a missing header, another algorithm or a wrong length is rejected up front.
 */
export function verifySignature(secret: string, rawBody: string | Buffer, header: string | null): boolean {
  if (!header || !header.startsWith(PREFIX)) return false;

  const expected = Buffer.from(signPayload(secret, rawBody), "utf8");
  const received = Buffer.from(header, "utf8");
  // timingSafeEqual throws on different lengths; the length itself is not secret.
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}
