# Decision log

Record every decision you (the engineer) made and every time you corrected the agent.
This is the evidence for the "Who decided what" and "Where the agent was wrong" slides.

| When | Area | Agent proposed | I decided / corrected | Why |
|---|---|---|---|---|
| Mon 09:30 | Architecture | — | Modular monolith, Server Actions + one webhook route | One engineer, one deployable, Vercel-native (ADR-1, ADR-3) |
| Sep 28 | Branching | Branch `eng-3-board` off `main`, per the skill's default | Branch off `eng-2-issues-core` instead, same reasoning as the earlier ENG-2 entry | `main` (and `eng-1-foundation`) still don't have the code this branch depends on — PR #1 (ENG-2 → eng-1-foundation) is still open |
| Sep 28 | Cycles: numbering | Add a counter column to `teams` (migration) | Approved the alternative: `MAX(number) + 1` inside one transaction, under `SELECT … FOR UPDATE` on the team row | No migration needed. The lock serializes concurrent creates, so it does not break the "never `MAX()+1`" rule, which is about issue identifiers and is only safe there with the team counter |
| Sep 28 | Cycles: overlap | Allow overlapping cycles | Approved: cycles cannot overlap; ranges are inclusive, so back-to-back cycles are fine but sharing a day is not. Checked in the dialog and again on the server | "Current cycle" must be unique, otherwise insights and the palette have no single answer |
| Sep 28 | Cycles: scope | — | Approved: scope = estimates of every issue except `Canceled`; completed = estimates of `Done`; unestimated issues count as 0 and are reported; percent is rounded down | Rounding down means 100% is only shown when every point is done (199 of 200 reads 99%) |
| Sep 28 | Insights: weeks | — | Approved: throughput uses Monday–Sunday weeks in UTC, the last 6 including the unfinished current week (drawn lighter), counted by `completedAt` | One definition of a week on server and client |
| Sep 28 | Dates: "today" | — | Approved: "today" is the UTC date, computed on the server and passed down. Consequence accepted: in the evening in the engineer's time zone the app already shows tomorrow | Server and client render the same text, no hydration mismatch |
| Sep 28 | Cycles: scope of work | Edit and delete cycles | Approved: create only for now. No edit or delete | FR-11 only asks for creation; anything else is scope the engineer did not request |
| Sep 28 | Insights: scope | Burndown chart | Not built. ENG-51 (burndown), ENG-52 and ENG-53 stay reserved | Reserved for the live demo (ENG-53) and the backlog |
| Sep 29 | Agent error | — | Corrected: `formatCycleRange` read the year from the local clock, which can differ between server and browser around New Year (found in code review) | Now takes the UTC `today` from the server and has unit tests |
| Sep 29 | Merging | Keep PRs #1–#4 stacked | Merged #1 → #4 in order into `eng-1-foundation`, then merged the stack to `main` in PR #6 | The engineer merges; the agent only opens PRs. `main` now has phases 1–5 |
| Sep 29 | Deploy | Deploy to Vercel before phase 6 | Deferred to the end (phase 7). Phase 6 is built and tested locally, with signed payloads | Deploy has open problems; nothing in phases 6–7 needs production until the final check |
| Sep 29 | Webhook secret | — | `GITHUB_WEBHOOK_SECRET` already exists in the local `.env`. The same value goes into Vercel and into the GitHub webhook's *Secret* field when the app is deployed | The real redeliver from GitHub needs a public URL, so it waits for the deploy |
| Sep 29 | Dev database | Delete the phase 5 test data (19 issues, 3 cycles, 21 sessions) and reset the issue counter | Not done: the delete was blocked by the permission classifier. Open: either the engineer allows it, or the phase 7 seed resets the data | Only test data, but a bulk delete needs explicit permission |
| Sep 29 | Review suggestions (PR #4) | Apply suggestion 6 now; leave 1–5 and 7 for the phase 7 polish pass | Suggestion 6 done in this entry. The other six are open, awaiting the engineer's decision | Suggestions: `groupBy` aggregation for progress, the 1,000-issue cap, moving `defaultDraft` and `paletteCycles` into the domain for tests, hiding "Plan a cycle" from members, `generateMetadata` for the cycle title, a concurrency integration test |
| Sep 29 | Webhook: data model | (A) nullable `activities.pull_request_id` FK, or (B) no migration, link only on `PR_LINKED` | Approved A (migration `activity_pull_request`) | FR-15 asks for the PR link on every GitHub entry, including status changes |
| Sep 29 | Webhook: rules | Drafts link but don't move; never move Done/Canceled back to In Review; closed unmerged only updates link state; closing keywords read from title and body | Approved as proposed | Keeps GitHub from undoing human decisions; `ready_for_review` is the real "up for review" signal |
| Sep 29 | Delegation | — | Engineer: "fix what's needed before the last phase, you can make the decisions". Entries below marked *delegated* were decided by the agent under that instruction | Stated here so the slides show who decided what |
| Sep 29 | Review suggestions (PR #8) | 10 optional suggestions, none must-fix | *Delegated.* Applied: lock issues before link rows, acknowledge unhandled actions before full validation, streaming 2 MB body cap, Node runtime, three accessibility fixes. Not applied: key links on repository id (data-model change, now backlog issue ENG-48); UI render tests (would add a testing library for little coverage) | The lock order removes a real deadlock with issue deletes; the rest are cheap and user-visible |
| Sep 29 | Review suggestions (PR #4) | Six open suggestions | *Delegated.* Applied: members see "View cycles" instead of "Plan a cycle" on Insights; cycle page title is the cycle name (per-request cached lookup, session-checked). Not applied: `groupBy` for progress and the 1,000-issue cap (53 issues, no measurable gain); moving `defaultDraft`/`paletteCycles` (refactor only); concurrency integration test (needs a database in CI) | Fix what users see; don't refactor for a scale the MVP won't reach |
| Sep 29 | npm audit | `npm audit fix --force` | *Delegated.* Not applied. The 4 high findings are inside the Prisma CLI (`deepmerge-ts`, `mysql2`), and the only fix is downgrading to Prisma 6 | The CLI merges only our own config and never loads MySQL; revisit when Prisma ships a patched 7.x |
| Sep 29 | Seed: runner | `node --experimental-strip-types` | *Delegated.* `tsx` as a dev dependency (`npx prisma db seed`) | The seed reuses the app's pure helpers through the `@/` alias, which plain Node can't resolve; Prisma's docs use tsx |
| Sep 29 | Seed: reset scope | — | Approved by the engineer: delete issues, cycles, labels, comments, activity, PR links and webhook deliveries; keep users, accounts and sessions; one transaction. Resolves the earlier "Dev database" row | The dev database was test leftovers only. Nobody is signed out, and the E2E bot keeps working |
| Sep 29 | Seed: dates | — | *Delegated.* Every date is relative to the run: 4 open issues overdue and 3 due within 2 days (ENG-53's definitions), 2 completions earlier today. Re-run `npx prisma db seed` before the demo | The board and Insights look current on the day, whatever day the seed ran |
| Sep 29 | Seed: content | — | *Delegated.* ENG-1 to ENG-7 are the real phase epics (same identifiers as the branches and commits); ENG-6 and ENG-38 link the real PRs #8 and #9; 4 fictional team members; ENG-51/52/53 Todo in Cycle 2 with their acceptance criteria, not implemented | The seeded story matches the git history |
| Sep 29 | E2E | — | *Delegated.* The happy path deletes the issue it creates (afterEach, also on failure) | E2E runs against the database the app shows; runs were leaving "E2E board test" issues on the board |
| Sep 29 | Layout at 768 px | — | *Delegated.* List rows hide label chips below 1024 px | With the sidebar open, titles were cut to a few letters; labels stay in the detail panel and filters |
| Sep 29 | Seed: env | Read `DIRECT_URL`/`DATABASE_URL` from `process.env` directly (flagged by the code reviewer) | *Delegated.* Fixed. The seed validates both URLs with `envSchema.pick(...)`, the app's own Zod rules. It can't import `src/lib/env.ts`, which is server-only and needs the whole app env | Same validation as the app. `prisma.config.ts` and `.env.example` updated to say so |
| Sep 29 | Seed: reset guard | Require a flag before wiping (reviewer suggestion) | *Delegated.* Not added. The seed prints the database host it wrote to | Resetting is the seed's job, and the documented command stays `npx prisma db seed`. Anyone running it should know it wipes issues |
| Sep 29 | Seed: ENG-51/52 cycle | Reviewer: §4 says ENG-51/52 "stay in the backlog"; move them out of Cycle 2 | *Delegated.* Kept in Cycle 2, status Todo | The engineer's phase 7 prompt says "status Todo in Cycle 2" for all three. "Backlog" in §4 means "not built", not the Backlog status. Cycle 2 therefore never reaches 100%, like a real cycle with carry-over |
| Sep 29 | Before the demo | — | *Delegated.* Run `npx prisma db seed` on the demo's UTC day, after the last E2E run | Due dates are relative to the UTC day. Each E2E run also advances the issue counter, and the seed resets it, so the live ENG-53 work starts from a clean ENG-54 |
| | | | | |

## Build timing

| Phase | Start | End | Notes |
|---|---|---|---|
| 1. Foundation | | | |
| 2. Issues core | | | |
| 3. Board | | | |
| 4. Command palette and shortcuts | | | |
| 5. Cycles and insights | | | |
| 6. GitHub integration | | | |
| 7. Seed, polish, tests, CI | | | |
| **Total** | | | |
