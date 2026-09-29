// FR-18 seed data: the backlog used to build Orbit, as a pure plan computed from "now".
// No database access here, so the dates and invariants are unit tested (tests/unit/seed-data.test.ts);
// prisma/seed.ts writes the plan.
//
// Every date is relative to the moment the seed runs, so re-running it before a demo keeps the
// board current: about 4 open issues are always overdue and 3 due within 2 days (ENG-53's rules).
import { todayUtc } from "@/features/cycles/domain";
import {
  formatIdentifier,
  fromDateOnly,
  PRIORITY_ORDER,
  TEAM_KEY,
  toDateOnly,
  type IssuePriority,
  type IssueStatus,
} from "@/features/issues/domain";

// ─── Team ────────────────────────────────────────────────

export const MEMBERS = {
  maya: { githubLogin: "maya-okafor", firstName: "Maya", lastName: "Okafor", role: "ADMIN" },
  diego: { githubLogin: "diego-ramirez", firstName: "Diego", lastName: "Ramírez", role: "MEMBER" },
  lena: { githubLogin: "lena-fischer", firstName: "Lena", lastName: "Fischer", role: "MEMBER" },
  sam: { githubLogin: "sam-patel", firstName: "Sam", lastName: "Patel", role: "MEMBER" },
} as const;

export type MemberKey = keyof typeof MEMBERS;

export function memberName(key: MemberKey): string {
  return `${MEMBERS[key].firstName} ${MEMBERS[key].lastName}`;
}

export const LABELS = {
  Frontend: "#5E6AD2",
  Backend: "#26B5CE",
  Infra: "#F2994A",
  Bug: "#EB5757",
  Feature: "#4CB782",
  Design: "#BB87FC",
} as const;

export type LabelName = keyof typeof LABELS;

/** The real repository: the two linked PRs below are the actual pull requests. */
export const REPO = "FeyoChavez/orbit";

// ─── Cycles ──────────────────────────────────────────────

/** Two-week cycles, inclusive day offsets from today: past, current, next. They never overlap. */
const CYCLES = [
  { number: 1, startDay: -21, endDay: -8 },
  { number: 2, startDay: -7, endDay: 6 },
  { number: 3, startDay: 7, endDay: 20 },
] as const;

// ─── Issues ──────────────────────────────────────────────

type IssueSpec = {
  n: number;
  title: string;
  description?: string;
  status: IssueStatus;
  priority: IssuePriority;
  estimate: number | null;
  labels: LabelName[];
  assignee: MemberKey | null;
  /** Defaults to maya, the team lead. */
  creator?: MemberKey;
  cycle: 1 | 2 | 3 | null;
  /** Offsets in days from today's UTC midnight; fractions are times of day. All negative. */
  created: number;
  started?: number;
  review?: number;
  done?: number;
  /** Done earlier today instead of on a day offset, so the current week in Insights is never empty. */
  doneHoursAgo?: number;
  canceled?: number;
  /** Calendar-day offset from today; null = no due date. */
  due?: number | null;
  /** A real pull request in REPO. `viaGitHub`: the webhook moved the issue (FR-15). */
  pr?: { number: number; viaGitHub: boolean };
};

const RESERVED_NOTE = "_Reserved: not part of the MVP build (see requirements §4)._";

const ISSUES: IssueSpec[] = [
  // Phase epics — the identifiers the real branches and commits use (eng-1-foundation … eng-7-seed-polish).
  {
    n: 1,
    title: "Foundation: scaffold app, schema, auth and CI",
    description:
      "Next.js App Router, shadcn/ui, Prisma schema, Auth.js with the GitHub allowlist, the app shell and CI.\n\n- [x] Scaffold\n- [x] Schema and first migration\n- [x] Sign-in and not-authorized pages\n- [x] CI on every PR",
    status: "DONE",
    priority: "HIGH",
    estimate: 8,
    labels: ["Infra", "Feature"],
    assignee: "maya",
    cycle: null,
    created: -42.6,
    started: -41.7,
    done: -26.3,
  },
  {
    n: 2,
    title: "Issues core: list, detail panel and activity log",
    description:
      "FR-02 to FR-06, FR-08 to FR-10 and FR-14. Transactional identifiers, status rules, activity for every field change.",
    status: "DONE",
    priority: "HIGH",
    estimate: 13,
    labels: ["Feature", "Frontend", "Backend"],
    assignee: "maya",
    cycle: 1,
    created: -24.6,
    started: -20.6,
    done: -14.2,
  },
  {
    n: 3,
    title: "Kanban board with drag and drop",
    description: "FR-07. Columns per status, dnd-kit, float `sortOrder` with midpoint insertion (ADR-7).",
    status: "DONE",
    priority: "HIGH",
    estimate: 8,
    labels: ["Feature", "Frontend"],
    assignee: "diego",
    cycle: 1,
    created: -24.5,
    started: -13.6,
    done: -10.3,
  },
  {
    n: 4,
    title: "Command palette and keyboard shortcuts",
    description: "FR-12, FR-13 and FR-17. ⌘K palette, `C`, `/`, `G` then `L`/`B`/`C`, `?` overlay.",
    status: "DONE",
    priority: "MEDIUM",
    estimate: 5,
    labels: ["Feature", "Frontend"],
    assignee: "lena",
    cycle: 1,
    created: -24.4,
    started: -11.6,
    done: -8.4,
  },
  {
    n: 5,
    title: "Cycles and insights dashboard",
    description: "FR-11 and FR-16. Cycle progress, issues by status, points completed, weekly throughput.",
    status: "DONE",
    priority: "HIGH",
    estimate: 8,
    labels: ["Feature", "Frontend", "Backend"],
    assignee: "maya",
    cycle: 2,
    created: -9.6,
    started: -7.6,
    done: -4.3,
  },
  {
    n: 6,
    title: "GitHub pull request webhook",
    description:
      "FR-15. Signed `pull_request` events link PRs, move issues to In Review, and to Done on merge with `Closes ENG-<n>`.",
    status: "DONE",
    priority: "URGENT",
    estimate: 8,
    labels: ["Feature", "Backend"],
    assignee: "maya",
    cycle: 2,
    created: -9.5,
    started: -4.6,
    review: -2.7,
    done: -2.4,
    due: -3,
    pr: { number: 8, viaGitHub: true },
  },
  {
    n: 7,
    title: "Seed data, polish pass and E2E happy path",
    description:
      "FR-18. Realistic backlog with relative due dates, skeletons and empty states in both themes, one Playwright happy path.",
    status: "IN_PROGRESS",
    priority: "HIGH",
    estimate: 5,
    labels: ["Feature", "Infra"],
    assignee: "maya",
    cycle: 2,
    created: -9.4,
    started: -1.6,
    due: 1,
  },

  // Foundation tasks (before cycles existed).
  { n: 8, title: "Set up Next.js App Router with strict TypeScript and Tailwind", status: "DONE", priority: "MEDIUM", estimate: 2, labels: ["Infra", "Frontend"], assignee: "diego", cycle: null, created: -42.5, started: -41.6, done: -40.3 },
  { n: 9, title: "Initialize shadcn/ui (new-york, zinc) and base components", status: "DONE", priority: "LOW", estimate: 1, labels: ["Frontend", "Design"], assignee: "lena", cycle: null, created: -42.5, started: -40.6, done: -39.4 },
  {
    n: 10,
    title: "Prisma schema with snake_case tables and list/board indexes",
    description: "All models from requirements §8, `@@map` to plural snake_case, indexes for status columns in order.",
    status: "DONE",
    priority: "HIGH",
    estimate: 5,
    labels: ["Backend"],
    assignee: "sam",
    cycle: null,
    created: -42.4,
    started: -40.5,
    done: -36.3,
    due: -37,
  },
  { n: 11, title: "GitHub sign-in with Auth.js and a username allowlist", status: "DONE", priority: "URGENT", estimate: 3, labels: ["Backend", "Feature"], assignee: "maya", cycle: null, created: -42.4, started: -37.6, done: -34.4 },
  { n: 12, title: "Validate environment variables with Zod", status: "DONE", priority: "MEDIUM", estimate: 1, labels: ["Backend", "Infra"], assignee: "sam", cycle: null, created: -41.6, started: -35.5, done: -34.6 },
  { n: 13, title: "Authenticated app shell: sidebar, top bar and theme toggle", status: "DONE", priority: "MEDIUM", estimate: 3, labels: ["Frontend", "Design"], assignee: "lena", cycle: null, created: -41.5, started: -35.6, done: -31.4 },
  { n: 14, title: "CI: lint, typecheck and unit tests on every PR", status: "DONE", priority: "HIGH", estimate: 2, labels: ["Infra"], assignee: "sam", cycle: null, created: -41.4, started: -32.6, done: -30.3 },
  { n: 15, title: "Health check endpoint", status: "DONE", priority: "LOW", estimate: 1, labels: ["Backend", "Infra"], assignee: "sam", creator: "sam", cycle: null, created: -33.5, started: -29.6, done: -29.2 },
  {
    n: 16,
    title: "Flaky CI: Prisma client missing on a cold cache",
    description: "`prisma generate` didn't run when the npm cache was restored. Generate in `postinstall`.",
    status: "DONE",
    priority: "HIGH",
    estimate: 1,
    labels: ["Infra", "Bug"],
    assignee: "sam",
    creator: "diego",
    cycle: null,
    created: -28.7,
    started: -28.5,
    done: -27.3,
  },

  // Cycle 1: issues core, board, palette.
  { n: 17, title: "Transactional ENG-<n> identifiers from the team counter", description: "ADR-8. Never `MAX() + 1`.", status: "DONE", priority: "URGENT", estimate: 3, labels: ["Backend"], assignee: "sam", cycle: 1, created: -24.3, started: -20.5, done: -19.3 },
  { n: 18, title: "Status transitions set and clear completedAt", status: "DONE", priority: "HIGH", estimate: 2, labels: ["Backend"], assignee: "sam", cycle: 1, created: -24.3, started: -19.6, done: -18.4 },
  { n: 19, title: "Activity log for every field change, in the same transaction", status: "DONE", priority: "HIGH", estimate: 5, labels: ["Backend", "Feature"], assignee: "maya", cycle: 1, created: -24.2, started: -20.4, done: -17.3 },
  { n: 20, title: "List view grouped by status with URL-synced filters", status: "DONE", priority: "MEDIUM", estimate: 5, labels: ["Frontend", "Feature"], assignee: "diego", cycle: 1, created: -24.2, started: -20.6, done: -16.4 },
  { n: 21, title: "Issue detail sheet with inline editing", status: "DONE", priority: "HIGH", estimate: 5, labels: ["Frontend", "Feature"], assignee: "diego", cycle: 1, created: -24.1, started: -18.6, done: -15.3, due: -16 },
  { n: 22, title: "Markdown descriptions and comments", status: "DONE", priority: "MEDIUM", estimate: 3, labels: ["Frontend"], assignee: "lena", cycle: 1, created: -24.1, started: -18.5, done: -15.4 },
  { n: 23, title: "Copyable git branch name (eng-<n>-slug)", description: "FR-14: slug max 40 chars, cut at a word boundary.", status: "DONE", priority: "LOW", estimate: 1, labels: ["Frontend", "Feature"], assignee: "diego", cycle: 1, created: -23.6, started: -15.6, done: -14.5 },
  { n: 24, title: "Optimistic updates with toast and rollback", status: "DONE", priority: "MEDIUM", estimate: 3, labels: ["Frontend"], assignee: "diego", cycle: 1, created: -23.5, started: -15.5, done: -13.3 },
  { n: 25, title: "Float sortOrder with midpoint insertion", status: "DONE", priority: "MEDIUM", estimate: 2, labels: ["Backend"], assignee: "sam", cycle: 1, created: -23.4, started: -13.5, done: -12.4 },
  { n: 26, title: "Keyboard-accessible drag and drop", status: "DONE", priority: "MEDIUM", estimate: 3, labels: ["Frontend", "Design"], assignee: "lena", cycle: 1, created: -23.4, started: -13.4, done: -11.3 },
  { n: 27, title: "Board refetches every 5 seconds", description: "ADR-6: polling, so webhook changes show up without a reload.", status: "DONE", priority: "LOW", estimate: 1, labels: ["Frontend"], assignee: "diego", cycle: 1, created: -23.3, started: -11.6, done: -10.6 },
  {
    n: 28,
    title: "Dropping a card while filtered lands it in the wrong position",
    description: "The midpoint used the filtered neighbors. Repro: filter by label, drag between two cards.",
    status: "DONE",
    priority: "HIGH",
    estimate: 2,
    labels: ["Frontend", "Bug"],
    assignee: "diego",
    creator: "lena",
    cycle: 1,
    created: -11.7,
    started: -11.4,
    done: -10.4,
  },
  { n: 29, title: "Shortcuts overlay and G-then-X navigation", status: "DONE", priority: "LOW", estimate: 2, labels: ["Frontend", "Design"], assignee: "lena", cycle: 1, created: -22.6, started: -10.6, done: -9.3 },
  {
    n: 30,
    title: "Shortcuts fire while typing in the comment box",
    status: "DONE",
    priority: "HIGH",
    estimate: 1,
    labels: ["Frontend", "Bug"],
    assignee: "lena",
    creator: "diego",
    cycle: 1,
    created: -9.8,
    started: -9.6,
    done: -8.6,
  },
  {
    n: 31,
    title: "Realtime board updates over WebSockets",
    description: "Push board changes instead of polling.",
    status: "CANCELED",
    priority: "MEDIUM",
    estimate: 5,
    labels: ["Backend", "Frontend"],
    assignee: null,
    creator: "diego",
    cycle: 1,
    created: -22.5,
    canceled: -12.4,
  },

  // Cycle 2: cycles and insights, webhook, deploy, seed and polish.
  { n: 32, title: "Cycle progress: scope, completed points and progress bar", status: "DONE", priority: "MEDIUM", estimate: 3, labels: ["Backend", "Frontend"], assignee: "sam", cycle: 2, created: -9.3, started: -6.6, done: -5.4 },
  { n: 33, title: "Insights charts: issues by status and weekly throughput", status: "DONE", priority: "MEDIUM", estimate: 3, labels: ["Frontend", "Design"], assignee: "lena", cycle: 2, created: -9.3, started: -6.5, done: -4.6 },
  {
    n: 34,
    title: "Cycle date range reads the year from the local clock",
    description: "Server and browser can disagree around New Year. Use the server's UTC today.",
    status: "DONE",
    priority: "MEDIUM",
    estimate: 1,
    labels: ["Frontend", "Bug"],
    assignee: "diego",
    creator: "sam",
    cycle: 2,
    created: -5.2,
    started: -4.7,
    done: -3.6,
  },
  { n: 35, title: "Verify X-Hub-Signature-256 with a timing-safe comparison", status: "DONE", priority: "URGENT", estimate: 2, labels: ["Backend"], assignee: "sam", cycle: 2, created: -9.2, started: -4.5, done: -3.4 },
  { n: 36, title: "Idempotent webhook deliveries", description: "Record `X-GitHub-Delivery` in the same transaction as the changes.", status: "DONE", priority: "HIGH", estimate: 2, labels: ["Backend"], assignee: "sam", cycle: 2, created: -9.2, started: -4.4, done: -3.3 },
  { n: 37, title: "Linked pull requests in the issue panel", status: "DONE", priority: "MEDIUM", estimate: 2, labels: ["Frontend", "Feature"], assignee: "diego", cycle: 2, created: -9.1, started: -3.6, doneHoursAgo: 5 },
  {
    n: 38,
    title: "Approve npm install scripts for Vercel builds",
    description: "npm now lists `@prisma/engines`, `prisma` and `unrs-resolver` as unreviewed; npm 12 would skip them.",
    status: "DONE",
    priority: "HIGH",
    estimate: 1,
    labels: ["Infra", "Bug"],
    assignee: "sam",
    creator: "sam",
    cycle: 2,
    created: -2.3,
    started: -2.2,
    review: -2.15,
    done: -2.05,
    pr: { number: 9, viaGitHub: true },
  },
  { n: 39, title: "Deploy to Vercel with production environment variables", status: "DONE", priority: "HIGH", estimate: 2, labels: ["Infra"], assignee: "maya", cycle: 2, created: -9.1, started: -2.6, doneHoursAgo: 3 },
  {
    n: 40,
    title: "Webhook: lock issues before link rows",
    description: "An issue delete locks the issue and then its links; the webhook took them in the opposite order.",
    status: "IN_REVIEW",
    priority: "MEDIUM",
    estimate: 1,
    labels: ["Backend", "Bug"],
    assignee: "sam",
    cycle: 2,
    created: -2.6,
    started: -1.8,
    review: -1.3,
    due: -1,
  },
  { n: 41, title: "Realistic seed with due dates relative to the run", status: "IN_PROGRESS", priority: "HIGH", estimate: 3, labels: ["Backend"], assignee: "maya", cycle: 2, created: -8.6, started: -1.5, due: 0 },
  { n: 42, title: "Screenshot pass: every view in light and dark", status: "TODO", priority: "MEDIUM", estimate: 2, labels: ["Design", "Frontend"], assignee: "lena", cycle: 2, created: -8.5, due: 2 },
  { n: 43, title: "Playwright happy path: create, move on the board, open", status: "IN_PROGRESS", priority: "MEDIUM", estimate: 2, labels: ["Infra"], assignee: "diego", cycle: 2, created: -8.5, started: -2.6, due: -2 },
  { n: 44, title: "Designed empty state for filters with no matches", status: "TODO", priority: "LOW", estimate: 1, labels: ["Design", "Frontend"], assignee: "lena", cycle: 2, created: -8.4, due: -3 },
  {
    n: 45,
    title: "Board columns clip at 768 px",
    description: "Repro: resize to 768 px wide. The last column is cut off instead of scrolling.",
    status: "IN_PROGRESS",
    priority: "MEDIUM",
    estimate: 2,
    labels: ["Frontend", "Bug"],
    assignee: "diego",
    creator: "lena",
    cycle: 2,
    created: -6.4,
    started: -4.3,
    due: -5,
  },

  // Cycle 3 and backlog.
  { n: 46, title: "GitHub avatars in the assignee picker", status: "TODO", priority: "LOW", estimate: 1, labels: ["Frontend", "Design"], assignee: "lena", cycle: 3, created: -4.4, due: 12 },
  { n: 47, title: "Rate-limit the webhook endpoint", status: "TODO", priority: "MEDIUM", estimate: 2, labels: ["Backend", "Infra"], assignee: "sam", cycle: 3, created: -3.5, due: 15 },
  {
    n: 48,
    title: "Key pull request links on repository id",
    description: "A renamed or transferred repository would create new links instead of updating the old ones.",
    status: "TODO",
    priority: "LOW",
    estimate: 3,
    labels: ["Backend"],
    assignee: "sam",
    cycle: 3,
    created: -1.9,
  },
  { n: 49, title: "Edit and delete cycles", description: "Out of the MVP: FR-11 only asks for creation.", status: "BACKLOG", priority: "NO_PRIORITY", estimate: 3, labels: ["Feature"], assignee: null, cycle: null, created: -7.5 },
  {
    n: 50,
    title: "Email notifications for assigned issues",
    status: "CANCELED",
    priority: "LOW",
    estimate: 5,
    labels: ["Feature", "Backend"],
    assignee: null,
    creator: "lena",
    cycle: null,
    created: -30.5,
    canceled: -20.4,
  },

  // Reserved (requirements §4): Todo in the current cycle, never implemented on main before the demo.
  {
    n: 51,
    title: "Cycle burndown chart",
    description: `The cycle page shows a burndown chart.\n\n## Acceptance criteria\n\n1. The cycle page shows a burndown chart (remaining points per day vs. ideal line).\n\n${RESERVED_NOTE}`,
    status: "TODO",
    priority: "MEDIUM",
    estimate: 5,
    labels: ["Feature", "Frontend"],
    assignee: null,
    cycle: 2,
    created: -8.3,
  },
  {
    n: 52,
    title: "AI effort estimate",
    description: `Suggest an estimate for an issue.\n\n## Acceptance criteria\n\n1. A "Suggest estimate" button returns a suggested point value with a rationale, applied only when the user accepts it.\n\n${RESERVED_NOTE}`,
    status: "TODO",
    priority: "LOW",
    estimate: 3,
    labels: ["Feature", "Backend"],
    assignee: null,
    cycle: 2,
    created: -8.3,
  },
  // No RESERVED_NOTE on ENG-53, on purpose: it is the live-demo issue (PROMPTS.md), and the agent
  // reads this description when it implements it on stage. A "don't build this" note would get in the way.
  {
    n: 53,
    title: "Overdue and at-risk indicators",
    description: [
      "Make late and soon-due work visible at a glance.",
      "",
      "## Acceptance criteria",
      "",
      '1. An issue whose due date is before today and whose status is not `Done` or `Canceled` shows a red "Overdue" badge.',
      '2. An issue due today or within the next 2 days, and not `In Review`, `Done` or `Canceled`, shows an amber "At risk" badge.',
      "3. Badges appear on list rows, board cards and the issue detail header.",
      '4. The list view has an "Overdue" filter chip that shows only overdue issues and is reflected in the URL.',
      "5. The state is derived from the due date and status — nothing new is stored in the database.",
    ].join("\n"),
    status: "TODO",
    priority: "HIGH",
    estimate: 3,
    labels: ["Feature", "Frontend"],
    assignee: null,
    cycle: 2,
    created: -8.2,
  },
];

const COMMENTS: { n: number; author: MemberKey; at: number; body: string }[] = [
  { n: 6, author: "maya", at: -2.9, body: "Tested with hand-signed deliveries locally: bad signature → 401, repeat delivery → no-op, merge with `Closes` → Done." },
  { n: 6, author: "sam", at: -2.8, body: "Looks good. One thing for later: GitHub doesn't retry failed deliveries on its own, so a 500 needs a manual redeliver." },
  { n: 31, author: "maya", at: -12.5, body: "Canceling. ADR-6: polling every 5 s is enough for a single team and has no moving parts on serverless." },
  { n: 40, author: "sam", at: -1.35, body: "Found in review. With the new order the delete and the webhook can't wait on each other." },
  { n: 45, author: "lena", at: -6.35, body: "Screenshot from a 768 px window: the Canceled column is cut in half." },
  { n: 7, author: "diego", at: -1.4, body: "The happy path test already exists in `smoke.spec.ts`; I'll make sure it still passes on the seeded data." },
];

// ─── Plan ────────────────────────────────────────────────

export type ActivityPlan = {
  n: number;
  at: Date;
  actor: MemberKey | null;
  type: "ISSUE_CREATED" | "FIELD_CHANGED" | "PR_LINKED";
  field: "status" | "assignee" | null;
  fromValue: string | null;
  toValue: string | null;
  /** The activity points at the issue's pull request link. */
  viaPullRequest: boolean;
};

export type IssuePlan = {
  n: number;
  identifier: string;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  estimate: number | null;
  labels: LabelName[];
  assignee: MemberKey | null;
  creator: MemberKey;
  cycle: 1 | 2 | 3 | null;
  sortOrder: number;
  dueDate: string | null;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  pullRequest: { number: number; url: string; state: "OPEN" | "MERGED"; createdAt: Date } | null;
};

export type SeedPlan = {
  today: string;
  cycles: { number: number; name: string; startsAt: string; endsAt: string }[];
  issues: IssuePlan[];
  activities: ActivityPlan[];
  comments: { n: number; author: MemberKey; at: Date; body: string }[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(date: string, days: number): string {
  return toDateOnly(new Date(fromDateOnly(date)!.getTime() + days * DAY_MS))!;
}

export function buildSeedPlan(now: Date): SeedPlan {
  const today = todayUtc(now);
  const midnight = fromDateOnly(today)!.getTime();
  // Offsets are negative, so every timestamp lands before today's UTC midnight, i.e. in the past.
  const at = (days: number) => new Date(midnight + days * DAY_MS);
  // "N hours ago", but never before today's midnight: still today, still in the past.
  const elapsedToday = (now.getTime() - midnight) / DAY_MS;
  const hoursAgo = (hours: number) => Math.max(0, elapsedToday - hours / 24);

  const cycles = CYCLES.map((cycle) => ({
    number: cycle.number,
    name: `Cycle ${cycle.number}`,
    startsAt: addDays(today, cycle.startDay),
    endsAt: addDays(today, cycle.endDay),
  }));

  const activities: ActivityPlan[] = [];
  const issues: IssuePlan[] = ISSUES.map((spec) => {
    const creator = spec.creator ?? "maya";
    const log = (entry: Omit<ActivityPlan, "n">) => activities.push({ n: spec.n, ...entry });
    const status = (days: number, actor: MemberKey | null, from: IssueStatus, to: IssueStatus, viaPullRequest = false) =>
      log({ at: at(days), actor, type: "FIELD_CHANGED", field: "status", fromValue: from, toValue: to, viaPullRequest });

    // Each lifecycle step defaults from the next one, so specs only give the dates that matter.
    const done =
      spec.status !== "DONE" ? undefined : spec.doneHoursAgo !== undefined ? hoursAgo(spec.doneHoursAgo) : spec.done;
    const review = spec.review ?? (done !== undefined ? done - 0.15 : undefined);
    const started = spec.started ?? (review !== undefined ? review - 1 : undefined);
    const viaGitHub = spec.pr?.viaGitHub ?? false;
    const worker = spec.assignee ?? creator;

    log({ at: at(spec.created), actor: creator, type: "ISSUE_CREATED", field: null, fromValue: null, toValue: null, viaPullRequest: false });
    if (spec.assignee && spec.assignee !== creator) {
      log({
        at: at(spec.created + 0.01),
        actor: creator,
        type: "FIELD_CHANGED",
        field: "assignee",
        fromValue: null,
        toValue: memberName(spec.assignee),
        viaPullRequest: false,
      });
    }
    if (spec.canceled !== undefined) status(spec.canceled, "maya", "TODO", "CANCELED");
    if (started !== undefined) status(started, worker, "TODO", "IN_PROGRESS");
    if (review !== undefined) {
      if (spec.pr) {
        log({ at: at(review - 0.001), actor: null, type: "PR_LINKED", field: null, fromValue: null, toValue: `${REPO}#${spec.pr.number}`, viaPullRequest: true });
      }
      status(review, viaGitHub ? null : worker, "IN_PROGRESS", "IN_REVIEW", viaGitHub);
    }
    if (done !== undefined) status(done, viaGitHub ? null : worker, "IN_REVIEW", "DONE", viaGitHub);

    const lastEvent = done ?? spec.canceled ?? review ?? started ?? spec.created;
    return {
      n: spec.n,
      identifier: formatIdentifier(TEAM_KEY, spec.n),
      title: spec.title,
      description: spec.description ?? null,
      status: spec.status,
      priority: spec.priority,
      estimate: spec.estimate,
      labels: spec.labels,
      assignee: spec.assignee,
      creator,
      cycle: spec.cycle,
      sortOrder: 0, // set below, per status column
      dueDate: spec.due === undefined || spec.due === null ? null : addDays(today, spec.due),
      createdAt: at(spec.created),
      updatedAt: at(lastEvent),
      completedAt: done !== undefined ? at(done) : null,
      pullRequest: spec.pr
        ? {
            number: spec.pr.number,
            url: `https://github.com/${REPO}/pull/${spec.pr.number}`,
            state: spec.status === "DONE" ? "MERGED" : "OPEN",
            createdAt: at(review! - 0.001),
          }
        : null,
    };
  });

  // Board and list order within each status: most urgent first, then newest (ADR-7 float order).
  const byStatus = new Map<IssueStatus, IssuePlan[]>();
  for (const issue of issues) byStatus.set(issue.status, [...(byStatus.get(issue.status) ?? []), issue]);
  for (const column of byStatus.values()) {
    column
      .sort((a, b) => urgency(a.priority) - urgency(b.priority) || b.n - a.n)
      .forEach((issue, index) => (issue.sortOrder = index));
  }

  activities.sort((a, b) => a.at.getTime() - b.at.getTime() || a.n - b.n);

  return {
    today,
    cycles,
    issues,
    activities,
    comments: COMMENTS.map((comment) => ({ ...comment, at: at(comment.at) })),
  };
}

/** Urgent first, "No priority" last (the picker lists it first, as the neutral choice). */
function urgency(priority: IssuePriority): number {
  return priority === "NO_PRIORITY" ? PRIORITY_ORDER.length : PRIORITY_ORDER.indexOf(priority);
}
