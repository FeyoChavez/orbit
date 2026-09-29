// List filters (FR-06) and their URL form. Pure: parsed on the server, built on the client.
//   /issues?status=todo,in_progress&priority=urgent&assignee=feyochavez,none&label=Bug&q=login
import { isIssuePriority, isIssueStatus, type IssuePriority, type IssueStatus } from "./domain";

/** Assignee filter value for issues with no assignee. */
export const UNASSIGNED = "none";

export type IssueFilters = {
  status: IssueStatus[];
  priority: IssuePriority[];
  /** Lowercase GitHub logins, or UNASSIGNED. */
  assignee: string[];
  /** Label names. */
  label: string[];
  q: string;
};

export const EMPTY_FILTERS: IssueFilters = { status: [], priority: [], assignee: [], label: [], q: "" };

export type SearchParams = Record<string, string | string[] | undefined>;

const MAX_VALUES = 50;
const MAX_QUERY_LENGTH = 200;

function list(value: string | string[] | undefined): string[] {
  const raw = Array.isArray(value) ? value.join(",") : (value ?? "");
  const values = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set(values)].slice(0, MAX_VALUES);
}

/** Unknown values are dropped rather than rejected: a stale or hand-edited URL still loads. */
export function parseIssueFilters(params: SearchParams): IssueFilters {
  const q = (Array.isArray(params.q) ? params.q[0] : params.q) ?? "";
  return {
    status: list(params.status)
      .map((value) => value.toUpperCase())
      .filter(isIssueStatus),
    priority: list(params.priority)
      .map((value) => value.toUpperCase())
      .filter(isIssuePriority),
    assignee: list(params.assignee).map((value) => value.toLowerCase()),
    label: list(params.label),
    q: q.trim().slice(0, MAX_QUERY_LENGTH),
  };
}

// Commas separate values, so they are the one character kept readable in the URL.
const encode = (value: string) => encodeURIComponent(value).replace(/%2C/gi, ",");

/**
 * Query string for the filters, merged over `base` (other params such as `issue` are kept).
 * Written by hand so lists read `status=todo,in_progress` instead of `status=todo%2Cin_progress`.
 */
export function buildIssuesQuery(filters: IssueFilters, base: SearchParams = {}): string {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(base)) {
    if (Object.hasOwn(EMPTY_FILTERS, key) || value === undefined) continue;
    entries.push([key, Array.isArray(value) ? value.join(",") : value]);
  }

  const lists: [keyof IssueFilters, string[]][] = [
    ["status", filters.status.map((value) => value.toLowerCase())],
    ["priority", filters.priority.map((value) => value.toLowerCase())],
    ["assignee", filters.assignee],
    ["label", filters.label.filter((value) => !value.includes(","))],
  ];
  for (const [key, values] of lists) {
    if (values.length > 0) entries.push([key, values.join(",")]);
  }
  if (filters.q.trim()) entries.push(["q", filters.q.trim()]);

  const query = entries.map(([key, value]) => `${key}=${encode(value)}`).join("&");
  return query ? `?${query}` : "";
}

export function hasActiveFilters(filters: IssueFilters): boolean {
  return (
    filters.status.length > 0 ||
    filters.priority.length > 0 ||
    filters.assignee.length > 0 ||
    filters.label.length > 0 ||
    filters.q !== ""
  );
}
