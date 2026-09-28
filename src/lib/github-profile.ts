// Maps a GitHub OAuth profile to the fields Orbit stores on a user.
// We keep only professional, public profile data: name, email, avatar, company, location, bio.

import { normalizeGithubLogin } from "./allowlist";

export type GithubProfile = {
  id: number | string;
  login: string;
  name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  company?: string | null;
  location?: string | null;
  bio?: string | null;
};

export type OrbitUserProfile = {
  id: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  image: string | null;
  githubLogin: string;
  company: string | null;
  location: string | null;
  bio: string | null;
};

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * GitHub exposes a single display name. We split it on the first space:
 * "Ada Lovelace" → Ada / Lovelace, "Feyo Chávez López" → Feyo / Chávez López.
 */
export function splitFullName(fullName: string | null | undefined): {
  firstName: string | null;
  lastName: string | null;
} {
  const parts = fullName?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0) return { firstName: null, lastName: null };
  const [firstName, ...rest] = parts;
  return { firstName, lastName: rest.length > 0 ? rest.join(" ") : null };
}

export function mapGithubProfile(profile: GithubProfile): OrbitUserProfile {
  const displayName = clean(profile.name);
  return {
    id: String(profile.id),
    name: displayName ?? profile.login,
    ...splitFullName(displayName),
    email: clean(profile.email)?.toLowerCase() ?? null,
    image: clean(profile.avatar_url),
    githubLogin: normalizeGithubLogin(profile.login),
    company: clean(profile.company),
    location: clean(profile.location),
    bio: clean(profile.bio),
  };
}
