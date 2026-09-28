import { describe, expect, it } from "vitest";

import { isAllowedGithubUser, normalizeGithubLogin, parseAllowlist } from "@/lib/allowlist";

describe("normalizeGithubLogin", () => {
  it("trims, lowercases and strips a leading @", () => {
    expect(normalizeGithubLogin("  @FeyoChavez ")).toBe("feyochavez");
  });
});

describe("parseAllowlist", () => {
  it("splits a comma-separated list", () => {
    expect(parseAllowlist("alice,bob,carol")).toEqual(["alice", "bob", "carol"]);
  });

  it("normalizes entries and drops empty ones", () => {
    expect(parseAllowlist(" Alice , @BOB,, ,carol ,")).toEqual(["alice", "bob", "carol"]);
  });

  it("removes duplicates regardless of case", () => {
    expect(parseAllowlist("alice,ALICE,@alice")).toEqual(["alice"]);
  });

  it("returns an empty list for an empty string", () => {
    expect(parseAllowlist("")).toEqual([]);
    expect(parseAllowlist(" , ,")).toEqual([]);
  });
});

describe("isAllowedGithubUser", () => {
  const allowlist = parseAllowlist("alice,bob");

  it("allows listed users regardless of case", () => {
    expect(isAllowedGithubUser("alice", allowlist)).toBe(true);
    expect(isAllowedGithubUser("Bob", allowlist)).toBe(true);
  });

  it("rejects users that are not listed", () => {
    expect(isAllowedGithubUser("mallory", allowlist)).toBe(false);
  });

  it("rejects missing logins", () => {
    expect(isAllowedGithubUser(null, allowlist)).toBe(false);
    expect(isAllowedGithubUser(undefined, allowlist)).toBe(false);
    expect(isAllowedGithubUser("", allowlist)).toBe(false);
  });

  it("does not match partial usernames", () => {
    expect(isAllowedGithubUser("ali", allowlist)).toBe(false);
    expect(isAllowedGithubUser("alice2", allowlist)).toBe(false);
  });

  it("rejects everyone when the allowlist is empty", () => {
    expect(isAllowedGithubUser("alice", [])).toBe(false);
  });
});
