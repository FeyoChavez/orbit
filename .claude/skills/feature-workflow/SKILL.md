---
name: feature-workflow
description: Use when implementing an Orbit issue (ENG-<n>), a new feature, or a bug fix. Enforces the team process - read the issue, branch, plan, implement, test, verify in the browser, review, commit and open a PR for human merge.
---

# Feature workflow

Follow every step in order. Do not skip steps to go faster. If a step fails, stop and report
instead of working around it.

## 1. Understand the issue

- If an identifier like `ENG-53` is given, read it from the database with the Supabase MCP
  (read-only), for example:
  `select identifier, title, description, status, priority, estimate from issues where identifier = 'ENG-53';`
- If the Supabase MCP is unavailable, ask the user to paste the issue.
- Restate the goal and the acceptance criteria in 3–5 bullets. Check them against
  `docs/requirements.md`. If anything is ambiguous or conflicts with an ADR, ask before continuing.

## 2. Branch

```bash
git switch main && git pull --ff-only
git switch -c eng-<n>-<short-slug>
```

## 3. Plan

Present a short plan before writing code:
- Files to create or change, and why
- Data model or migration changes (flag these clearly — they need explicit approval)
- How it will be tested
- Risks or open questions

Wait for the user's approval. Apply their corrections to the plan before implementing.

## 4. Implement

- Follow `CLAUDE.md`: logic in `features/*/service.ts`, Zod validation, server-side auth checks,
  activity logging for issue field changes, shadcn/ui components, skeletons and empty states.
- Keep the change focused on the issue. No unrelated refactors.
- Server secrets (for example `ANTHROPIC_API_KEY`) are only used in server code.

## 5. Test

- Add or update unit tests for the new logic.
- Run and make sure all pass:

```bash
npm run lint && npm run typecheck && npm test
```

## 6. Verify in the browser

- Make sure `npm run dev` is running (start it in the background if needed).
- With the Playwright MCP, open `http://localhost:3000`, walk through the new flow as a user,
  and check each acceptance criterion.
- Take a screenshot of the finished feature and report what you verified.

## 7. Review

- Delegate a review of the diff to the `code-reviewer` subagent.
- Fix every "must fix" finding. List "suggestions" in the PR body instead of silently applying them.

## 8. Commit and open the PR

- Conventional commit: `<type>(<scope>): <summary> (ENG-<n>)`
- Push the branch.
- Open a PR with the GitHub MCP:
  - Title: `ENG-<n>: <summary>`
  - Body: summary of changes, how it was tested (commands run, what Playwright verified),
    reviewer suggestions not applied, and `Closes ENG-<n>` on its own line.

## 9. Hand off

Report the PR link and a 3-line summary. **Never merge the PR** — the engineer reviews and merges.
