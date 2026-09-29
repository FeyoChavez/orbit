import { OrbitLogo } from "@/components/icons";
import { cn } from "@/lib/utils";

export function AuthCard({
  icon,
  title,
  description,
  children,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border/80 bg-card/80 p-8 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] backdrop-blur-sm dark:shadow-none",
        className,
      )}
    >
      <div className="flex flex-col items-center text-center">
        <div className="mb-5 flex size-10 items-center justify-center rounded-lg border border-border/80 bg-background shadow-xs">
          {icon ?? <OrbitLogo className="size-5" />}
        </div>
        <h1 className="text-[15px] font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="mt-6 flex flex-col gap-3">{children}</div>
    </div>
  );
}
