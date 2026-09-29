// Pure parsing of issue references in pull requests (FR-15). No Prisma or server-only imports.
import { formatIdentifier, TEAM_KEY } from "@/features/issues/domain";

/** Upper bound on issues one pull request can touch, so a pasted list can't fan out unbounded. */
export const MAX_REFERENCES = 20;

// `\b` on both sides: `XENG-4` and `ENG-420` never match `ENG-4`. Case-insensitive because
// branch names are lowercase (`eng-42-fix-login`, FR-14).
const referencePattern = () => new RegExp(`\\b${TEAM_KEY}-([1-9]\\d{0,8})\\b`, "gi");
const closingPattern = () => new RegExp(`\\b(?:closes|fixes)\\s+${TEAM_KEY}-([1-9]\\d{0,8})\\b`, "gi");

function collect(pattern: RegExp, texts: (string | null | undefined)[]): string[] {
  const found = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const match of text.matchAll(pattern)) {
      found.add(formatIdentifier(TEAM_KEY, Number(match[1])));
      if (found.size === MAX_REFERENCES) return [...found];
    }
  }
  return [...found];
}

/** Every `ENG-<n>` in the PR title, body or head branch, normalized, first-seen order, no duplicates. */
export function parseReferences(title: string, body: string | null, branch: string): string[] {
  return collect(referencePattern(), [title, body, branch]);
}

/** Issues the PR closes on merge: `Closes ENG-<n>` or `Fixes ENG-<n>` in the title or body. */
export function parseClosingReferences(title: string, body: string | null): string[] {
  return collect(closingPattern(), [title, body]);
}
