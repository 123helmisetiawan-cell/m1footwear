import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "accent" | "ghost" | "link";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-foreground text-inverse border border-foreground hover:bg-surface-inverse/88 disabled:bg-surface-muted disabled:text-subtle disabled:border-border",
  secondary:
    "bg-transparent text-foreground border border-border-strong hover:bg-foreground hover:text-inverse disabled:border-border disabled:text-subtle disabled:hover:bg-transparent",
  accent:
    "bg-accent text-accent-ink border border-accent hover:bg-accent-hover disabled:bg-surface-muted disabled:text-subtle disabled:border-border",
  ghost:
    "bg-transparent text-foreground border border-transparent hover:bg-surface-muted disabled:text-subtle disabled:hover:bg-transparent",
  link:
    "bg-transparent text-foreground border-0 p-0 h-auto min-h-0 underline underline-offset-4 decoration-border-strong hover:text-accent hover:decoration-accent disabled:text-subtle",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-xs tracking-[0.12em]",
  md: "h-11 px-6 text-xs tracking-[0.14em]",
  lg: "h-13 px-8 text-xs tracking-[0.16em]",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string
): string {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium uppercase transition-[color,background-color,border-color,transform,opacity] duration-[var(--duration-fast)] cursor-pointer active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100",
    variant === "link" ? "tracking-[0.06em] normal-case text-sm" : SIZE_CLASSES[size],
    VARIANT_CLASSES[variant],
    className
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      {loading ? (
        <>
          <span
            aria-hidden="true"
            className="inline-block h-3.5 w-3.5 animate-spin rounded-full border border-current border-t-transparent"
          />
          <span>Memproses...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export interface ButtonLinkProps extends ComponentPropsWithoutRef<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
