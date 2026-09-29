import { describe, expect, it } from "vitest";

import { BRANCH_SLUG_MAX_LENGTH, branchName, slugify } from "@/features/issues/domain";

describe("slugify", () => {
  it("lowercases and hyphenates words", () => {
    expect(slugify("Fix login redirect")).toBe("fix-login-redirect");
  });

  it("collapses punctuation and whitespace into single hyphens", () => {
    expect(slugify("  Add  /api/health — endpoint!! ")).toBe("add-api-health-endpoint");
  });

  it("strips accents and drops characters with no ASCII form", () => {
    expect(slugify("Añadir café à la carte")).toBe("anadir-cafe-a-la-carte");
    expect(slugify("Ship it 🚀 today")).toBe("ship-it-today");
  });

  it("keeps digits", () => {
    expect(slugify("Upgrade to Next 16.3")).toBe("upgrade-to-next-16-3");
  });

  it("returns an empty string when nothing is sluggable", () => {
    expect(slugify("🚀🔥")).toBe("");
    expect(slugify("   ")).toBe("");
  });

  it(`caps the slug at ${BRANCH_SLUG_MAX_LENGTH} characters, cutting at a word boundary`, () => {
    const slug = slugify("Implement the issues core with filters, search and a detail panel");
    expect(slug.length).toBeLessThanOrEqual(BRANCH_SLUG_MAX_LENGTH);
    expect(slug).toBe("implement-the-issues-core-with-filters");
  });

  it("keeps a word that ends exactly at the limit", () => {
    const title = "a".repeat(10) + " " + "b".repeat(29) + " tail"; // 40 chars before " tail"
    expect(slugify(title)).toBe(`${"a".repeat(10)}-${"b".repeat(29)}`);
  });

  it("hard-cuts a single word longer than the limit", () => {
    expect(slugify("x".repeat(60))).toBe("x".repeat(BRANCH_SLUG_MAX_LENGTH));
  });

  it("never ends with a hyphen", () => {
    const slug = slugify("Refactor the service layer --- and more words after it");
    expect(slug.endsWith("-")).toBe(false);
    expect(slug.length).toBeLessThanOrEqual(BRANCH_SLUG_MAX_LENGTH);
  });
});

describe("branchName", () => {
  it("prefixes the lowercase identifier", () => {
    expect(branchName("ENG-42", "Fix login redirect")).toBe("eng-42-fix-login-redirect");
  });

  it("limits only the slug, not the identifier", () => {
    const name = branchName("ENG-1234", "Rework the notification settings page for teams with many members");
    expect(name.startsWith("eng-1234-")).toBe(true);
    expect(name.slice("eng-1234-".length).length).toBeLessThanOrEqual(BRANCH_SLUG_MAX_LENGTH);
  });

  it("falls back to the identifier when the title has no slug", () => {
    expect(branchName("ENG-7", "🚀")).toBe("eng-7");
  });
});
