import { describe, expect, it } from "vitest";

import { readBodyWithLimit } from "@/lib/read-body";

function streamed(body: string) {
  return new Request("http://localhost/", { method: "POST", body: new Blob([body]).stream(), duplex: "half" } as RequestInit);
}

describe("readBodyWithLimit", () => {
  it("returns the exact bytes of a body within the limit", async () => {
    const body = await readBodyWithLimit(new Request("http://localhost/", { method: "POST", body: "héllo" }), 64);
    expect(body?.toString("utf8")).toBe("héllo");
  });

  it("accepts a body exactly at the limit", async () => {
    expect((await readBodyWithLimit(streamed("x".repeat(10)), 10))?.length).toBe(10);
  });

  it("stops reading once a streamed body passes the limit", async () => {
    expect(await readBodyWithLimit(streamed("x".repeat(11)), 10)).toBeNull();
  });

  it("trusts a declared content-length over the limit without reading", async () => {
    const request = new Request("http://localhost/", { method: "POST", body: "x", headers: { "content-length": "999" } });
    expect(await readBodyWithLimit(request, 10)).toBeNull();
  });

  it("returns an empty buffer when there is no body", async () => {
    expect(await readBodyWithLimit(new Request("http://localhost/"), 10)).toEqual(Buffer.alloc(0));
  });
});
