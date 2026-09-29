# Orbit — project guide for Claude

Orbit is a Linear-inspired issue tracker for small engineering teams. It is a premium MVP
built to demonstrate professional, AI-assisted engineering. **The human engineer owns every
product and architecture decision. You execute, propose, and flag risks — you do not decide
scope or architecture on your own.**

Full requirements and architecture decisions: `docs/requirements.md`. Read it before any
feature work. If a request conflicts with it, stop and ask.

## Stack

- Next.js (App Router, latest stable), React, TypeScript (strict)
- Tailwind CSS + shadcn/ui (new-york style, zinc base, CSS variables), lucide-react icons
- Prisma ORM + PostgreSQL on Supabase (`DATABASE_URL` pooled, `DIRECT_URL` for migrations)
- Auth.js (next-auth v5) with the GitHub provider and a username allowlist
- Zod for every input; dnd-kit for drag and drop; shadcn `Command` (cmdk) for the palette
- shadcn charts (Recharts) for insights
- Vitest for unit tests, Playwright for end-to-end tests
- Deployed on Vercel; CI on GitHub Actions

## Commands

```bash
npm run dev          # local dev server on http://localhost:3000
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit tests
npm run test:e2e     # Playwright end-to-end tests
npx prisma migrate dev --name <name>   # create and apply a migration
npx prisma db seed   # load seed data
```

Before saying a task is done, `lint`, `typecheck` and `test` must all pass.

## Architecture (see ADRs in docs/requirements.md)

```
src/
  app/
    (auth)/login/            # sign-in page
    (app)/                   # authenticated shell: sidebar, command palette
      issues/                # list view (default)
      board/                 # kanban view
      cycles/[id]/           # cycle detail
      insights/              # dashboard
    api/
      webhooks/github/route.ts   # the ONLY public mutation endpoint
      health/route.ts
  features/
    issues/      actions.ts  service.ts  schemas.ts  components/
    comments/    ...
    cycles/      ...
    activity/    ...
    github/      ...         # webhook verification + PR → issue logic
    insights/    ...
  components/ui/             # shadcn components (generated, do not hand-edit style tokens)
  components/                # shared app components
  lib/  db.ts  auth.ts  utils.ts  env.ts
prisma/  schema.prisma  seed.ts
tests/   unit/  e2e/
docs/    requirements.md  decision-log.md
```

### Rules

- **Business logic lives in `features/*/service.ts`.** Server Actions and route handlers only
  authenticate, validate with Zod, call a service, and revalidate. Components never touch Prisma.
- **Every mutation checks the session on the server.** Admin-only actions check the role.
- **Every change to an issue field goes through the service** so the activity log is written in
  the same transaction.
- Issue identifiers (`ENG-<n>`) come from the team counter, incremented inside a transaction.
  Never compute them with `MAX() + 1`.
- Status transitions: entering `DONE` sets `completedAt`; leaving `DONE` clears it.
- The GitHub webhook verifies `X-Hub-Signature-256` with `GITHUB_WEBHOOK_SECRET` using a
  timing-safe comparison, and is idempotent via the `WebhookDelivery` table.
- Environment variables are read only through `src/lib/env.ts` (validated with Zod).
  Never hardcode secrets. Never expose server secrets to client components.
- Prisma models use `@@map` to snake_case plural table names (`issues`, `cycles`, `activities`…).

## UI and UX conventions

- Visual language: minimal, Linear/Vercel-like. Neutral zinc palette, one accent color,
  hairline borders, generous spacing, 13–14 px UI text, subtle 150 ms transitions.
- Use shadcn/ui components before writing custom ones. Keep styling in Tailwind classes.
- Every async view has a skeleton loader. Every list has a designed empty state.
- Mutations are optimistic where the user expects instant feedback (status, priority, drag and drop),
  with a toast and rollback on error.
- Light, dark and system themes must all look right.
- Keyboard first: every primary action is reachable from the command palette.
- Accessible: visible focus rings, labels on icon-only buttons, AA contrast.

## Testing

- Unit tests for services and pure helpers (identifier generation, status transitions,
  branch-name slug, webhook reference parsing, signature verification).
- One Playwright happy path: sign in (test session helper), create an issue, move it on the board,
  open it in the detail panel.
- New features ship with tests for their core logic.

## Git workflow

- Never commit directly to `main`. Branch names: `eng-<n>-<short-slug>`.
- Conventional commits referencing the issue: `feat(issues): add overdue badge (ENG-53)`.
- PR title `ENG-<n>: <summary>`; PR body includes `Closes ENG-<n>`, what changed, and test evidence.
- You may open PRs. **Only the human merges.**
- Use the `feature-workflow` skill for any issue, feature or bug fix.

## Reserved issues — do NOT implement unless explicitly asked

ENG-51 (cycle burndown chart), ENG-52 (AI effort estimate) and ENG-53 (overdue and at-risk indicators)
exist in the seed data as `Todo`. ENG-53 is reserved for the live demo. Do not build any of them,
stub them, or add code "in preparation" for them.

## When unsure

Ask. Prefer a short question over an assumption that changes the data model, the auth model,
the public API surface, or a dependency.
