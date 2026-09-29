// Serializable view models passed from server components to client components.
// Calendar dates (startsAt, endsAt) are YYYY-MM-DD.
import type { IssueListItem } from "@/features/issues/types";

import type { CycleProgress } from "./domain";

export type CycleSummary = {
  id: string;
  number: number;
  name: string;
  startsAt: string;
  endsAt: string;
  progress: CycleProgress;
};

export type CycleDetail = CycleSummary & { issues: IssueListItem[] };
