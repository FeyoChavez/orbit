import { NextResponse } from "next/server";

import { isHandledAction } from "@/features/github/domain";
import { deliveryHeadersSchema, pullRequestActionSchema, pullRequestEventSchema } from "@/features/github/schemas";
import { processPullRequestEvent } from "@/features/github/service";
import { verifySignature } from "@/features/github/signature";
import { revalidateIssueViews } from "@/features/issues/revalidate";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { readBodyWithLimit } from "@/lib/read-body";

// The only public mutation endpoint (ADR-3). Authenticated by the HMAC signature, not a session.
export const dynamic = "force-dynamic";
// HMAC verification uses node:crypto.
export const runtime = "nodejs";

/** Pull request payloads are a few KB; GitHub caps them at 25 MB. Anything this big is not ours. */
const MAX_BODY_BYTES = 2 * 1024 * 1024;

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const deliveryId = request.headers.get("x-github-delivery");
  const event = request.headers.get("x-github-event");
  const base = { deliveryId, event };

  const rawBody = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (!rawBody) {
    logger.warn("github.webhook.rejected", { ...base, reason: "too_large" });
    return reply(413, { error: "Payload too large" });
  }

  // Verify before looking at anything the sender controls.
  if (!verifySignature(env.GITHUB_WEBHOOK_SECRET, rawBody, request.headers.get("x-hub-signature-256"))) {
    logger.warn("github.webhook.rejected", { ...base, reason: "bad_signature" });
    return reply(401, { error: "Invalid signature" });
  }

  const headers = deliveryHeadersSchema.safeParse({ deliveryId, event });
  if (!headers.success) {
    logger.warn("github.webhook.rejected", { ...base, reason: "missing_headers" });
    return reply(400, { error: "Missing X-GitHub-Delivery or X-GitHub-Event" });
  }
  if (headers.data.event === "ping") {
    logger.info("github.webhook", { ...base, result: "pong" });
    return reply(200, { ok: true, result: "pong" });
  }
  if (headers.data.event !== "pull_request") {
    logger.info("github.webhook", { ...base, result: "ignored", reason: "event" });
    return reply(200, { ok: true, result: "ignored" });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString("utf8"));
  } catch {
    logger.warn("github.webhook.rejected", { ...base, reason: "invalid_json" });
    return reply(400, { error: "Invalid JSON" });
  }
  // Unhandled actions (edited, labeled, synchronize…) are acknowledged before the full payload is
  // validated, so a field we never read can't turn them into failed deliveries in GitHub.
  const actionOnly = pullRequestActionSchema.safeParse(json);
  if (actionOnly.success && !isHandledAction(actionOnly.data.action)) {
    logger.info("github.webhook", { ...base, action: actionOnly.data.action, result: "ignored", reason: "action" });
    return reply(200, { ok: true, result: "ignored" });
  }

  const payload = pullRequestEventSchema.safeParse(json);
  if (!payload.success) {
    logger.warn("github.webhook.rejected", {
      ...base,
      reason: "invalid_payload",
      path: payload.error.issues[0]?.path.join("."),
    });
    return reply(400, { error: "Unexpected pull_request payload" });
  }

  const { action, pull_request: pr, repository } = payload.data;
  const context = { ...base, action, repo: repository.full_name, pr: pr.number };
  try {
    const outcome = await processPullRequestEvent(headers.data.deliveryId, payload.data);
    if (outcome.result === "processed") revalidateIssueViews();
    logger.info("github.webhook", { ...context, ...outcome, durationMs: Date.now() - startedAt });
    return reply(200, { ok: true, result: outcome.result });
  } catch (error) {
    // 5xx so the delivery shows as failed in GitHub and can be redelivered; nothing was committed.
    logger.error("github.webhook.failed", {
      ...context,
      error: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - startedAt,
    });
    return reply(500, { error: "Internal error" });
  }
}
