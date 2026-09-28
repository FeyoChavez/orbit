# Prompts para Claude Code

Cópialos en Claude Code (VS Code) **en orden**, una fase a la vez. Antes de cada fase activa
**plan mode** (Shift+Tab hasta ver "plan mode"), revisa el plan, corrígelo si hace falta, anota
tus correcciones en `docs/decision-log.md` y solo entonces apruébalo.

Al terminar cada fase: revisa el PR que abre Claude, haz merge tú y anota la hora en el decision log.

---

## Fase 1 — Foundation

```text
Read CLAUDE.md and docs/requirements.md carefully. We are starting Orbit from an empty repo.

Goal of this phase: the foundation only.
1. Scaffold a Next.js app (App Router, TypeScript strict, Tailwind, ESLint, src/ directory) in the current folder, keeping CLAUDE.md, docs/, .claude/ and .mcp.json intact.
2. Initialize shadcn/ui (new-york, zinc, CSS variables) and add the components we will need: button, input, textarea, badge, dialog, sheet, dropdown-menu, popover, command, select, tooltip, avatar, separator, skeleton, sonner, calendar, chart, tabs, scroll-area, kbd if available.
3. Add Prisma with PostgreSQL (DATABASE_URL + DIRECT_URL) and write the full schema from section 8 of the requirements, with @@map to snake_case plural tables and the indexes you think the list/board views need. Create the first migration.
4. Set up Auth.js v5 with the GitHub provider, the Prisma adapter, and the ALLOWED_GITHUB_USERS allowlist. Add a sign-in page and a "not authorized" page.
5. Add src/lib/env.ts validating all env vars with Zod, and a .env.example.
6. Build the authenticated app shell: collapsible sidebar (Issues, Board, Cycles, Insights), top bar with search trigger and user menu, theme toggle (light/dark/system). It must already look premium: Linear-like, minimal, hairline borders.
7. Add Vitest and Playwright configs, scripts lint/typecheck/test/test:e2e, and a GitHub Actions workflow that runs lint, typecheck and unit tests on every PR (keep it under 2 minutes; cache npm).
8. Add /api/health.

Work on branch eng-1-foundation. Do not implement issues, board or any feature yet.
Present your plan first, including the Prisma schema, before writing code.
```

## Fase 2 — Issues core

```text
Use the feature-workflow skill. Implement the issues core: FR-02 to FR-06, FR-08 to FR-10 and FR-14 from docs/requirements.md.

Key points:
- Issue service with transactional ENG-<n> identifier generation, status transition rules (completedAt), and activity logging for every field change in the same transaction.
- List view grouped by status with filters (status, assignee, priority, label) and search, synced to the URL.
- Issue detail as a right-side Sheet with inline editing of every field, markdown description, comments, and an activity timeline.
- Create-issue dialog.
- Copyable branch name (eng-<n>-<slug>, slug max 40 chars).
- Priority and status icons that look like a polished product.
- Optimistic updates with toast + rollback.
- Unit tests for identifier generation, status transitions and the branch-name slug.

Branch: eng-2-issues-core.
```

## Fase 3 — Board

```text
Use the feature-workflow skill. Implement FR-07: the kanban board.

- Columns per status with issue counts; cards show identifier, title, priority, labels, assignee avatar and estimate.
- Drag and drop with dnd-kit between and within columns, keyboard accessible.
- Persist order with a float sortOrder and midpoint insertion (ADR-7): one row update per move.
- Optimistic update, rollback on error, activity entry when the status changes.
- The board refetches every 5 seconds (ADR-6) so external changes (the GitHub webhook later) appear without reload.
- Smooth drag animations and a clear drop indicator.

Branch: eng-3-board.
```

## Fase 4 — Command palette y atajos

```text
Use the feature-workflow skill. Implement FR-12, FR-13 and FR-17.

- Cmd/Ctrl+K command palette (shadcn Command): create issue, search and jump to any issue by identifier or title, navigate to views, toggle theme, and — when an issue is open — change its status or priority.
- Global shortcuts: C create, / search, G then L list, G then B board, G then C cycles, Esc closes panels, ? shows a shortcuts overlay. Shortcuts must not fire while typing in inputs.
- Show shortcut hints in menus and tooltips.

Branch: eng-4-command-palette.
```

## Fase 5 — Cycles e insights

```text
Use the feature-workflow skill. Implement FR-11 and FR-16.

- Cycles: admins create cycles (name, start, end); issues can be assigned to a cycle from the detail panel and the palette. Cycle page with scope (points), completed points, progress bar and the list of its issues.
- Insights page with shadcn charts: issues by status, points completed in the current cycle, and throughput (issues completed per week for the last 6 weeks).
- Do NOT build a burndown chart: that is ENG-51, which stays in the backlog.

Branch: eng-5-cycles-insights.
```

## Fase 6 — Integración con GitHub

```text
Use the feature-workflow skill. Implement FR-15: the GitHub webhook.

- POST /api/webhooks/github handles pull_request events.
- Verify X-Hub-Signature-256 with GITHUB_WEBHOOK_SECRET using a timing-safe comparison; reject invalid signatures with 401.
- Idempotency: store X-GitHub-Delivery in WebhookDelivery; a repeated delivery is a no-op.
- PR opened / reopened / ready_for_review that references ENG-<n> in title, body or branch → link the PR and move the issue to In Review.
- PR closed with merged=true and "Closes ENG-<n>" or "Fixes ENG-<n>" (case-insensitive) → move the issue to Done.
- Every change creates an activity entry with actor "GitHub" and the PR link. Structured logs for each delivery.
- The issue detail panel shows linked PRs with their state.
- Unit tests: signature verification, reference parsing, idempotency.

Branch: eng-6-github-webhook.
```

## Fase 7 — Seed, pulido y E2E

```text
Use the feature-workflow skill. Implement FR-18 and a final polish pass.

1. prisma/seed.ts: team ENG; 3–4 members; labels (frontend, backend, infra, bug, feature, design); cycles "Cycle 1" (past), "Cycle 2" (current), "Cycle 3" (next). Issues ENG-1 to ENG-50 must be the real backlog we used to build Orbit (foundation, issues core, board, palette, cycles, insights, webhook, seed, CI...) with realistic statuses, estimates, dates and activity history so insights look alive.
   Also create, with status Todo in Cycle 2 and the exact acceptance criteria from section 4 of the requirements: ENG-51 "Cycle burndown chart", ENG-52 "AI effort estimate", ENG-53 "Overdue and at-risk indicators". Do not implement them.
   Due dates must be computed relative to the moment the seed runs (not hardcoded), so that at any time there are about 4 open issues already past due and about 3 open issues due within the next 2 days, spread across statuses and assignees. Some Done issues can have past due dates too.
2. Polish: skeletons on every view, designed empty states, consistent spacing and typography, hover and focus states, both themes checked. Use the Playwright MCP to screenshot each view in light and dark and fix what looks off.
3. One Playwright E2E happy path: create an issue, move it on the board, open its detail.
4. Make sure lint, typecheck, unit tests and CI all pass.

Branch: eng-7-seed-polish.
```

---

## Prompt del live coding (el miércoles)

Es el único cambio en vivo. Dilo en voz alta mientras lo escribes:

```text
Implement ENG-53 using the feature-workflow skill.
```

Eso es todo: la skill hace que Claude lea el issue desde Supabase, cree la rama, proponga el
plan, implemente, pruebe, verifique con Playwright, pida revisión al subagente y abra el PR.
Tu trabajo en escena es **revisar el plan en voz alta y corregir al menos una cosa** (ver el
guion en `PLAN.md`).
