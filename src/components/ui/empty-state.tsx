import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  eyebrow,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start border border-border bg-surface px-6 py-10 md:px-10 md:py-12",
        className
      )}
    >
      {eyebrow ? (
        <p className="text-[11px] font-semibold tracking-[0.22em] text-accent uppercase">
          {eyebrow}
        </p>
      ) : null}
      <h3 className="mt-2 font-serif text-2xl font-medium text-foreground md:text-3xl">
        {title}
      </h3>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
        {description}
      </p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
