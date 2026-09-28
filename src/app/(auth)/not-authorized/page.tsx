import { ShieldXIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";

import { signOutAction } from "../actions";
import { AuthCard } from "../auth-card";
import { SubmitButton } from "../submit-button";

export const metadata: Metadata = { title: "Not authorized" };

export default async function NotAuthorizedPage() {
  // A session can exist here if the user was removed from the allowlist after signing in.
  const user = await getCurrentUser();

  return (
    <AuthCard
      icon={<ShieldXIcon className="size-5 text-destructive" aria-hidden="true" />}
      title="You don't have access to Orbit"
      description="Your GitHub account isn't on this workspace's allowlist. Ask an admin to add your username, then sign in again."
    >
      {user ? (
        <form action={signOutAction}>
          <SubmitButton variant="outline" className="h-9 w-full text-[13px]" pendingLabel="Signing out…">
            Sign out
          </SubmitButton>
        </form>
      ) : (
        <Button asChild variant="outline" className="h-9 w-full text-[13px]">
          <Link href="/login">Back to sign in</Link>
        </Button>
      )}
      <p className="text-center text-xs text-muted-foreground">
        Using a different GitHub account? Sign out of github.com first.
      </p>
    </AuthCard>
  );
}
