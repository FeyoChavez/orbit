import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-1 items-center justify-center p-8", className)}>
      <div className="flex max-w-sm flex-col items-center text-center">
        <div className="relative mb-5">
          <div aria-hidden="true" className="absolute inset-0 -z-10 scale-150 rounded-full bg-brand/10 blur-xl" />
          <div className="flex size-11 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground shadow-xs">
            <Icon className="size-5" aria-hidden="true" />
          </div>
        </div>
        <h2 className="text-[14px] font-medium tracking-tight">{title}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{description}</p>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
    </div>
  );
}
