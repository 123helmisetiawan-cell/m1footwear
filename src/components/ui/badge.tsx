import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant =
  | "default"
  | "accent"
  | "muted"
  | "outline"
  | "success"
  | "warning"
  | "danger";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: "bg-foreground text-inverse border-foreground",
  accent: "bg-accent text-accent-ink border-accent",
  muted: "bg-surface-muted text-foreground border-transparent",
  outline: "bg-transparent text-foreground border-border-strong",
  success: "bg-success-soft text-success border-success/25",
  warning: "bg-warning-soft text-warning border-warning/25",
  danger: "bg-danger-soft text-danger border-danger/25",
};

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

export function Badge({ variant = "default", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center border px-2 py-0.5 text-[11px] font-medium tracking-[0.12em] uppercase",
        BADGE_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
