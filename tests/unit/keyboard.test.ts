// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { CHORD_DESTINATIONS, isTypingTarget } from "@/lib/keyboard";

describe("isTypingTarget", () => {
  // contentEditable is covered by inspection, not here: jsdom doesn't implement
  // HTMLElement.isContentEditable (https://github.com/jsdom/jsdom/issues/1670), so there is no
  // way to exercise that branch under this test environment.
  it("is true for inputs, textareas and selects", () => {
    expect(isTypingTarget(document.createElement("input"))).toBe(true);
    expect(isTypingTarget(document.createElement("textarea"))).toBe(true);
    expect(isTypingTarget(document.createElement("select"))).toBe(true);
  });

  it("is false for ordinary elements and non-element targets", () => {
    expect(isTypingTarget(document.createElement("div"))).toBe(false);
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("CHORD_DESTINATIONS", () => {
  it("maps g-then-key to the matching view", () => {
    expect(CHORD_DESTINATIONS.l).toBe("/issues");
    expect(CHORD_DESTINATIONS.b).toBe("/board");
    expect(CHORD_DESTINATIONS.c).toBe("/cycles");
  });
});
