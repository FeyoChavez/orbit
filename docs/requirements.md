# Orbit — Requirements

> Orbit is a Linear-inspired issue tracker for small engineering teams.
> It is built as a demonstration of professional, AI-assisted software engineering:
> a human engineer owns every decision, an AI agent (Claude Code) executes.

## 1. Context and goals

| | |
|---|---|
| **Problem** | Small engineering teams need a fast, keyboard-first way to plan and track work, connected to their Git workflow. |
| **Primary goal** | A premium, production-quality MVP that can be demoed live and extended live with one small feature. |
| **Audience of the demo** | IT executives who used to program and want to understand how software is built with AI agents today. |
| **Success criteria** | The product looks and feels premium, every core flow works end to end, it is deployed on Vercel, and a new feature can go from issue to production in under 15 minutes on stage. |

## 2. Users and roles

| Role | Can do |
|---|---|
| **Admin** | Everything a member can, plus manage cycles, labels and team settings. |
| **Member** | Create, edit, move and comment on issues; view cycles and insights. |

Sign-in is restricted to an allowlist of GitHub usernames (env var `ALLOWED_GITHUB_USERS`).

## 3. Functional requirements (MVP)

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-01 | **Authentication** with GitHub | Users sign in with GitHub. Only allowlisted usernames get in; others see a clear "not authorized" page. Sessions persist across reloads. |
| FR-02 | **Team** | A single team with key `ENG`. Team holds the issue counter used for identifiers. |
| FR-03 | **Issues CRUD** | An issue has: title, description (markdown), status, priority, assignee, labels, estimate (points), cycle, due date. Each issue gets a sequential identifier `ENG-<n>`, generated safely inside a DB transaction. |
| FR-04 | **Statuses** | `Backlog`, `Todo`, `In Progress`, `In Review`, `Done`, `Canceled`. Moving to `Done` sets `completedAt`; moving out of `Done` clears it. |
| FR-05 | **Priorities** | `No priority`, `Urgent`, `High`, `Medium`, `Low`, each with its own icon. |
| FR-06 | **List view** | Issues grouped by status, with filters (status, assignee, priority, label) and text search. Filters are reflected in the URL. |
| FR-07 | **Board view** | Kanban by status with drag and drop. Updates are optimistic and persisted; order within a column is persisted. |
| FR-08 | **Issue detail** | Opens as a side panel. All fields editable inline. Shows comments and an activity timeline. |
| FR-09 | **Activity log** | Every change to status, priority, assignee, estimate, cycle or title is recorded with actor, old value, new value and timestamp. |
| FR-10 | **Comments** | Members can add markdown comments to an issue. |
| FR-11 | **Cycles** | Admins create cycles (name, start, end). Issues can be assigned to a cycle. The cycle page shows scope, completed points and progress. |
| FR-12 | **Command palette** | `Cmd/Ctrl + K` opens a palette to create an issue, jump to any issue by identifier or title, navigate views, and change the status of the open issue. |
| FR-13 | **Keyboard shortcuts** | `C` create issue, `/` focus search, `G then L` list, `G then B` board, `G then C` cycles, `Esc` closes panels. A `?` overlay lists shortcuts. |
| FR-14 | **Git branch name** | Each issue shows a copyable branch name: `eng-<n>-<slug-of-title>` (slug max 40 chars). |
| FR-15 | **GitHub integration** | A webhook endpoint receives `pull_request` events. PR opened whose title, body or branch references `ENG-<n>` → issue moves to `In Review` and the PR is linked. PR merged with `Closes ENG-<n>` or `Fixes ENG-<n>` → issue moves to `Done`. Each change appears in the activity log with actor "GitHub". |
| FR-16 | **Insights** | Dashboard with issues by status, points completed in the current cycle, and throughput (issues completed per week, last 6 weeks). |
| FR-17 | **Theme** | Light, dark and system themes. |
| FR-18 | **Seed data** | A seed script loads a realistic dataset: the actual backlog used to build Orbit, three cycles, labels and team members. |

## 4. Reserved issues (NOT part of the MVP build)

These issues are created in the seed data with status `Todo`. They must **not** be implemented on `main` before the presentation.

**ENG-53 is the live demo change.** ENG-51 and ENG-52 stay in the backlog so the board looks like a real project.

| ID | Issue | Acceptance criteria |
|---|---|---|
| **ENG-53** | **Overdue and at-risk indicators** (live demo) | 1. An issue whose due date is before today and whose status is not `Done` or `Canceled` shows a red "Overdue" badge. 2. An issue due today or within the next 2 days, and not `In Review`, `Done` or `Canceled`, shows an amber "At risk" badge. 3. Badges appear on list rows, board cards and the issue detail header. 4. The list view has an "Overdue" filter chip that shows only overdue issues and is reflected in the URL. 5. The state is derived from the due date and status — nothing new is stored in the database. |
| ENG-51 | Cycle burndown chart (backlog) | The cycle page shows a burndown chart (remaining points per day vs. ideal line). |
| ENG-52 | AI effort estimate (backlog) | A "Suggest estimate" button returns a suggested point value with a rationale, applied only when the user accepts it. |

## 5. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Performance | UI interactions feel instant (optimistic updates). List view with 500 issues renders in under 1 s on a laptop. |
| NFR-02 | Security | Every mutation is authorized on the server. Every input is validated with Zod. Secrets live only in environment variables. Webhook requests are verified with an HMAC-SHA256 signature. |
| NFR-03 | Reliability | Webhook handling is idempotent (a repeated delivery changes nothing). Identifier generation cannot produce duplicates under concurrency. |
| NFR-04 | Accessibility | All flows are keyboard-navigable, focus is always visible, contrast meets WCAG AA in both themes. |
| NFR-05 | Responsiveness | Desktop-first; usable down to 768 px wide. |
| NFR-06 | Quality | TypeScript strict mode, ESLint clean, unit tests for domain logic, one end-to-end happy path. CI must pass before merging to `main`. |
| NFR-07 | Observability | Structured logs for webhook processing; full audit trail through the activity log. |
| NFR-08 | Maintainability | Feature-based modules; business logic in services, never in components or route handlers. |
| NFR-09 | Look and feel | Premium, minimal, Linear/Vercel-like visual language built on shadcn/ui: subtle borders, restrained color, smooth micro-interactions, skeleton loaders, thoughtful empty states. |

## 6. Out of scope

Multiple workspaces or teams, email or push notifications, file attachments, real-time multi-user sync (polling is used instead), mobile apps, billing.

## 7. Architecture decisions

These were decided by the engineer before any code was written.

| # | Decision | Rationale | Alternatives rejected |
|---|---|---|---|
| ADR-1 | **Modular monolith** in Next.js App Router | One deployable, one engineer, Vercel-native, fastest path to a robust MVP. | Separate API service; microservices (unjustified complexity at this scale). |
| ADR-2 | **PostgreSQL on Supabase + Prisma** | Highly relational data (issues, labels, cycles, activity). Supabase gives managed Postgres and an MCP server; Prisma gives type-safe access and migrations. | SQLite (no persistence on Vercel serverless); NoSQL (poor fit for relations). |
| ADR-3 | **Server Actions for UI mutations, Route Handlers only for external callers** (webhook, health check) | Keeps the UI simple and typed; the only public HTTP surface is what outsiders need. | A full REST API for internal UI use. |
| ADR-4 | **Service layer** per feature | Business rules (identifiers, status transitions, activity logging) live in one testable place. | Logic inside components or actions. |
| ADR-5 | **Auth.js with GitHub provider** + allowlist | The audience and the workflow are GitHub-centric; no passwords to manage. | Email/password; Supabase Auth (would split the data layer's ownership). |
| ADR-6 | **Polling for freshness** (board refetches every few seconds) | Simple and reliable on serverless; enough for the webhook to update the board on stage. | WebSockets / Realtime (more moving parts for little demo value). |
| ADR-7 | **Float `sortOrder`** with midpoint insertion | Drag and drop reorder with a single row update. | Rewriting every row's index on each move. |
| ADR-8 | **Per-team counter row updated in a transaction** for `ENG-<n>` | Guarantees unique, gap-tolerant sequential identifiers. | `MAX(number) + 1` (race conditions). |

## 8. Data model (conceptual)

- **User** — GitHub identity, name, avatar, role.
- **Team** — key (`ENG`), name, `issueCounter`.
- **Issue** — number, identifier, title, description, status, priority, estimate, sortOrder, dueDate, completedAt, team, assignee, creator, cycle, timestamps.
- **Label** and **IssueLabel** (many-to-many).
- **Cycle** — number, name, startsAt, endsAt.
- **Comment** — issue, author, body, timestamps.
- **Activity** — issue, actor (nullable for GitHub), type, field, fromValue, toValue, createdAt.
- **PullRequestLink** — issue, repo, number, url, state.
- **WebhookDelivery** — GitHub delivery id (unique), event, receivedAt. Used for idempotency.
- Auth.js tables (Account, Session, VerificationToken).
