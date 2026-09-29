import { beforeEach, describe, expect, it, vi } from "vitest";

import { signPayload } from "@/features/github/signature";

vi.mock("server-only", () => ({}));

const SECRET = "test-webhook-secret-0123456789";
vi.mock("@/lib/env", () => ({ env: { GITHUB_WEBHOOK_SECRET: SECRET } }));

const revalidateIssueViews = vi.fn();
vi.mock("@/features/issues/revalidate", () => ({ revalidateIssueViews }));

const processPullRequestEvent = vi.fn();
vi.mock("@/features/github/service", () => ({ processPullRequestEvent }));

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
vi.mock("@/lib/logger", () => ({ logger }));

const { POST } = await import("@/app/api/webhooks/github/route");

const payload = JSON.stringify({
  action: "opened",
  pull_request: {
    number: 12,
    title: "ENG-7: Fix login",
    body: null,
    html_url: "https://github.com/acme/orbit/pull/12",
    draft: false,
    merged: false,
    head: { ref: "eng-7-fix-login" },
  },
  repository: { full_name: "acme/orbit" },
});

function request(body: string, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/webhooks/github", {
    method: "POST",
    body,
    headers: {
      "content-type": "application/json",
      "x-github-event": "pull_request",
      "x-github-delivery": "d-1",
      "x-hub-signature-256": signPayload(SECRET, body),
      ...headers,
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  processPullRequestEvent.mockResolvedValue({ result: "processed", state: "OPEN", issues: [], unknown: [] });
});

describe("POST /api/webhooks/github", () => {
  it("rejects an invalid signature with 401 before touching the service", async () => {
    const response = await POST(request(payload, { "x-hub-signature-256": signPayload("wrong-secret-value", payload) }));
    expect(response.status).toBe(401);
    expect(processPullRequestEvent).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith("github.webhook.rejected", expect.objectContaining({ reason: "bad_signature" }));
  });

  it("rejects a missing signature with 401", async () => {
    const unsigned = new Request("http://localhost/api/webhooks/github", {
      method: "POST",
      body: payload,
      headers: { "x-github-event": "pull_request", "x-github-delivery": "d-1" },
    });
    expect((await POST(unsigned)).status).toBe(401);
  });

  it("rejects a body changed after signing", async () => {
    const response = await POST(request(payload.replace("ENG-7", "ENG-8"), { "x-hub-signature-256": signPayload(SECRET, payload) }));
    expect(response.status).toBe(401);
  });

  it("processes a signed pull_request delivery and revalidates the issue views", async () => {
    const response = await POST(request(payload));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, result: "processed" });
    expect(processPullRequestEvent).toHaveBeenCalledWith("d-1", expect.objectContaining({ action: "opened" }));
    expect(revalidateIssueViews).toHaveBeenCalledOnce();
    expect(logger.info).toHaveBeenCalledWith(
      "github.webhook",
      expect.objectContaining({ deliveryId: "d-1", action: "opened", repo: "acme/orbit", pr: 12, result: "processed" }),
    );
  });

  it("answers a duplicate delivery with 200 and no revalidation", async () => {
    processPullRequestEvent.mockResolvedValue({ result: "duplicate" });
    const response = await POST(request(payload));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, result: "duplicate" });
    expect(revalidateIssueViews).not.toHaveBeenCalled();
  });

  it("answers ping and ignores other events", async () => {
    expect(await (await POST(request("{}", { "x-github-event": "ping" }))).json()).toMatchObject({ result: "pong" });
    expect(await (await POST(request("{}", { "x-github-event": "push" }))).json()).toMatchObject({ result: "ignored" });
    expect(processPullRequestEvent).not.toHaveBeenCalled();
  });

  it("returns 400 for a signed but malformed payload", async () => {
    expect((await POST(request("not json"))).status).toBe(400);
    expect((await POST(request(JSON.stringify({ action: "opened" })))).status).toBe(400);
    expect(processPullRequestEvent).not.toHaveBeenCalled();
  });

  it("returns 400 when the delivery id is missing", async () => {
    const response = await POST(request(payload, { "x-github-delivery": "" }));
    expect(response.status).toBe(400);
  });

  it("returns 500 so GitHub marks the delivery failed when processing throws", async () => {
    processPullRequestEvent.mockRejectedValue(new Error("db down"));
    const response = await POST(request(payload));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Internal error" });
    expect(logger.error).toHaveBeenCalledWith("github.webhook.failed", expect.objectContaining({ error: "db down" }));
  });

  it("rejects an oversized body with 413 when content-length says so", async () => {
    const response = await POST(request(payload, { "content-length": String(3 * 1024 * 1024) }));
    expect(response.status).toBe(413);
  });

  it("rejects an oversized body with 413 even without a content-length", async () => {
    const big = "x".repeat(3 * 1024 * 1024);
    const streamed = new Request("http://localhost/api/webhooks/github", {
      method: "POST",
      body: new Blob([big]).stream(),
      duplex: "half",
      headers: { "x-github-event": "pull_request", "x-github-delivery": "d-1", "x-hub-signature-256": signPayload(SECRET, big) },
    } as RequestInit);
    expect(streamed.headers.get("content-length")).toBeNull();

    const response = await POST(streamed);
    expect(response.status).toBe(413);
    expect(processPullRequestEvent).not.toHaveBeenCalled();
  });

  it("acknowledges an unhandled action without validating the rest of the payload", async () => {
    // A branch name longer than the schema allows would be a 400 if it were validated.
    const edited = JSON.stringify({ action: "edited", pull_request: { head: { ref: "x".repeat(1_000) } } });
    const response = await POST(request(edited));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, result: "ignored" });
    expect(processPullRequestEvent).not.toHaveBeenCalled();
  });
});
