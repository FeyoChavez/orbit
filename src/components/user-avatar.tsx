import { CircleDashedIcon } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export function initials(name: string | null | undefined) {
  const parts = (name ?? "?").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
}

/** Small round avatar with initials fallback; a dashed circle when there is no user. */
export function UserAvatar({
  user,
  className,
}: {
  user: { name: string; image: string | null } | null;
  className?: string;
}) {
  if (!user) {
    return (
      <CircleDashedIcon
        className={cn("size-5 shrink-0 text-muted-foreground/70", className)}
        aria-label="Unassigned"
        role="img"
      />
    );
  }
  return (
    <Avatar className={cn("size-5 shrink-0 border border-border/70", className)}>
      {user.image ? <AvatarImage src={user.image} alt="" /> : null}
      <AvatarFallback className="text-[9px] font-medium">{initials(user.name)}</AvatarFallback>
    </Avatar>
  );
}
