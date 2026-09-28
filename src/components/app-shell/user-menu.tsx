"use client";

import { LogOutIcon } from "lucide-react";
import { useTransition } from "react";

import { signOutAction } from "@/app/(auth)/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type ShellUser = {
  name: string | null;
  email: string | null;
  image: string | null;
  githubLogin: string | null;
  role: "ADMIN" | "MEMBER" | null;
};

function initials(name: string | null, fallback: string | null) {
  const source = name ?? fallback ?? "?";
  const parts = source.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
}

export function UserMenu({ user }: { user: ShellUser }) {
  const [isSigningOut, startSignOut] = useTransition();
  const displayName = user.name ?? user.githubLogin ?? "Account";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="rounded-full transition-opacity duration-150 hover:opacity-85 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        aria-label={`Account menu for ${displayName}`}
      >
        <Avatar className="size-7 border border-border/80">
          {user.image ? <AvatarImage src={user.image} alt="" /> : null}
          <AvatarFallback className="text-[11px] font-medium">
            {initials(user.name, user.githubLogin)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex items-start gap-3 py-2 font-normal">
          <Avatar className="size-9 border border-border/80">
            {user.image ? <AvatarImage src={user.image} alt="" /> : null}
            <AvatarFallback className="text-xs font-medium">
              {initials(user.name, user.githubLogin)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-[13px] font-medium text-foreground">{displayName}</p>
              {user.role === "ADMIN" ? (
                <Badge variant="secondary" className="h-4 rounded px-1 text-[10px] font-medium">
                  Admin
                </Badge>
              ) : null}
            </div>
            {user.githubLogin ? (
              <p className="truncate text-xs text-muted-foreground">@{user.githubLogin}</p>
            ) : null}
            {user.email ? <p className="truncate text-xs text-muted-foreground">{user.email}</p> : null}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isSigningOut}
          onSelect={() => startSignOut(() => signOutAction())}
          className="gap-2 text-[13px]"
        >
          <LogOutIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          {isSigningOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
