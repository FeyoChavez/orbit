# Orbit

An issue tracker for small engineering teams, inspired by Linear. Fast, keyboard first and connected to GitHub: open a pull request and the issue moves by itself.

![Board in dark mode, with one column per status](docs/images/board.webp)

| Issues | Insights |
|---|---|
| ![Issues grouped by status, with filters](docs/images/issues.webp) | ![Points completed, issues by status and weekly throughput](docs/images/insights.webp) |

I built it to show how I work with AI agents: I write the requirements, make the architecture decisions and review every pull request, and Claude Code writes the code. The [requirements](docs/requirements.md), the [prompts](PROMPTS.md) and the [decision log](docs/decision-log.md), including the times I corrected the agent, are all in this repository.

[The live app](https://orbit-mu-rust.vercel.app) only lets in GitHub users on an allowlist, so the screenshots are the quickest way to see it. They use the sample data that ships with the project.

## What it does

- **Issues:** status, priority, assignee, labels, estimate, cycle and due date, edited in a side panel with comments and a full activity history.
- **Board:** drag and drop between and within columns, also with the keyboard.
- **Command palette:** `Ctrl/Cmd + K` creates issues, jumps to any of them and changes their status. There are shortcuts for everything else, and `?` lists them.
- **Cycles and insights:** scope and progress per cycle, issues by status and completed work per week.
- **GitHub:** a pull request that mentions `ENG-12` moves that issue to *In Review*. Merging it with `Closes ENG-12` moves it to *Done*.
- **Light and dark themes**, and a layout that works on phones.

![Command palette over the issue list](docs/images/command-palette.webp)

## Decisions worth a look

- **Issue numbers never repeat.** They come from a counter updated inside the same transaction that creates the issue, not from `MAX() + 1`.
- **Moving a card writes one row.** Order is a decimal number, and a card takes the midpoint between its neighbors.
- **The GitHub webhook trusts nothing.** It checks the signature with a timing-safe comparison, limits the body size, and ignores a delivery it has already processed.
- **Every change leaves a trace.** The history entry is saved in the same transaction as the change.
- **GitHub does not reopen finished work.** Opening a pull request never moves an issue that is already *Done* or *Canceled*.
- **Access is checked on every request.** Removing someone from the allowlist locks them out, even with a session open.

The reasons, and the options that were rejected, are in the [requirements](docs/requirements.md#7-architecture-decisions).

## Stack

Next.js 16 (App Router, Server Actions), React 19, TypeScript, PostgreSQL on Supabase, Prisma 7, Auth.js, Tailwind CSS 4, shadcn/ui, dnd-kit, Recharts and Zod. Tested with Vitest and Playwright, checked on every pull request with GitHub Actions, and deployed on Vercel.

```
src/
  app/         routes, sign-in and the GitHub webhook
  features/    issues, comments, cycles, activity, github, insights
  components/  shared UI
  lib/         database, sign-in, environment
prisma/        schema, migrations and sample data
tests/         unit and browser tests
docs/          requirements and decision log
```

## Run it locally

You need Node.js 22, a PostgreSQL database and a [GitHub OAuth App](https://github.com/settings/developers) with the callback `http://localhost:3000/api/auth/callback/github`. If the database is not on Supabase, set its time zone to UTC.

```bash
npm install
cp .env.example .env       # fill it in: each variable is explained there
npx prisma migrate deploy
npx prisma db seed         # sample data; it deletes any existing issues
npm run dev                # http://localhost:3000
```

Add your GitHub username to `ALLOWED_GITHUB_USERS`, or you will not be able to sign in.

## Tests

```bash
npm run lint && npm run typecheck
npm test                   # unit tests, no database
npm run test:e2e           # browser test, needs the database
```

The browser test signs in as `orbit-e2e-bot`, so add it to `ALLOWED_GITHUB_USERS` too.
