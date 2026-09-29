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
