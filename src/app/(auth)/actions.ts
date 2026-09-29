"use server";

import { signIn, signOut } from "@/lib/auth";

export async function signInWithGithub() {
  await signIn("github", { redirectTo: "/issues" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
