import type { DefaultSession } from "next-auth";

import type { Role } from "@/generated/prisma/enums";

declare module "next-auth" {
  interface User {
    role?: Role;
    githubLogin?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    company?: string | null;
    location?: string | null;
    bio?: string | null;
  }

  interface Session {
    user: {
      id: string;
      role?: Role;
      githubLogin?: string | null;
      firstName?: string | null;
      lastName?: string | null;
    } & DefaultSession["user"];
  }
}
