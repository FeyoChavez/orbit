// Pure helpers for the GitHub username allowlist (ALLOWED_GITHUB_USERS).
// GitHub logins are case-insensitive, so everything is compared lowercase.

export function normalizeGithubLogin(login: string): string {
  return login.trim().replace(/^@/, "").toLowerCase();
}

/** Parses a comma-separated list such as "alice, @Bob ,carol" into ["alice", "bob", "carol"]. */
export function parseAllowlist(raw: string): string[] {
  const logins = raw.split(",").map(normalizeGithubLogin).filter(Boolean);
  return [...new Set(logins)];
}

export function isAllowedGithubUser(
  login: string | null | undefined,
  allowlist: readonly string[],
): boolean {
  if (!login) return false;
  return allowlist.includes(normalizeGithubLogin(login));
}
