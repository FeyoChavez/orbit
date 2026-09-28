import "server-only";

import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { redirect } from "next/navigation";
import { cache } from "react";

import { isAllowedGithubUser } from "@/lib/allowlist";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { mapGithubProfile } from "@/lib/github-profile";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  secret: env.AUTH_SECRET,
  // Database sessions: revocable, and the test session helper can create them directly.
  session: { strategy: "database" },
  providers: [
    GitHub({
      clientId: env.AUTH_GITHUB_ID,
      clientSecret: env.AUTH_GITHUB_SECRET,
      // Default scope (read:user user:email): public profile and email only.
      profile: (profile) => mapGithubProfile(profile),
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    // Runs before Auth.js creates the user, so rejected accounts are never stored.
    signIn({ account, profile }) {
      if (account?.provider !== "github") return false;
      const login = typeof profile?.login === "string" ? profile.login : null;
      return isAllowedGithubUser(login, env.ALLOWED_GITHUB_USERS) ? true : "/not-authorized";
    },
    session({ session, user }) {
      session.user.id = user.id;
      session.user.role = user.role;
      session.user.githubLogin = user.githubLogin;
      session.user.firstName = user.firstName;
      session.user.lastName = user.lastName;
      return session;
    },
  },
});

/** The signed-in user for this request, or null. Deduplicated per request. */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  return session?.user ?? null;
});

/**
 * Use at the top of every authenticated page, loader and Server Action.
 * The allowlist is re-checked on each request, so removing a username from
 * ALLOWED_GITHUB_USERS revokes access even for existing sessions.
 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAllowedGithubUser(user.githubLogin, env.ALLOWED_GITHUB_USERS)) {
    redirect("/not-authorized");
  }
  return user;
}
