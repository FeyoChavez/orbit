import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GitHubIcon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";

import { signInWithGithub } from "../actions";
import { AuthCard } from "../auth-card";
import { SubmitButton } from "../submit-button";

export const metadata: Metadata = { title: "Sign in" };

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied: "This account isn't allowed to sign in to Orbit.",
  Configuration: "Sign-in is misconfigured on the server. Contact an admin.",
  Verification: "That sign-in link is no longer valid. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/issues");

  const { error } = await searchParams;
  const errorCode = typeof error === "string" ? error : undefined;
  const errorMessage = errorCode
    ? (ERROR_MESSAGES[errorCode] ?? "Something went wrong while signing in. Please try again.")
    : null;

  return (
    <AuthCard title="Sign in to Orbit" description="Plan, track and ship work with your team.">
      {errorMessage ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-center text-[13px] text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}
      <form action={signInWithGithub}>
        <SubmitButton className="h-9 w-full text-[13px]" pendingLabel="Redirecting to GitHub…">
          <GitHubIcon />
          Continue with GitHub
        </SubmitButton>
      </form>
      <p className="text-center text-xs text-muted-foreground">
        Access is limited to invited GitHub accounts.
      </p>
    </AuthCard>
  );
}
