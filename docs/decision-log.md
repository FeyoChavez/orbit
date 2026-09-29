# Decision log

Record every decision you (the engineer) made and every time you corrected the agent.
This is the evidence for the "Who decided what" and "Where the agent was wrong" slides.

| When | Area | Agent proposed | I decided / corrected | Why |
|---|---|---|---|---|
| Mon 09:30 | Architecture | — | Modular monolith, Server Actions + one webhook route | One engineer, one deployable, Vercel-native (ADR-1, ADR-3) |
| Sep 28 | Branching | Branch `eng-3-board` off `main`, per the skill's default | Branch off `eng-2-issues-core` instead, same reasoning as the earlier ENG-2 entry | `main` (and `eng-1-foundation`) still don't have the code this branch depends on — PR #1 (ENG-2 → eng-1-foundation) is still open |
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
