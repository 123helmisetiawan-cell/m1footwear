import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type AspectRatio = "4/5" | "3/4" | "1/1" | "16/10";

const ASPECT_CLASSES: Record<AspectRatio, string> = {
  "4/5": "aspect-[4/5]",
  "3/4": "aspect-[3/4]",
  "1/1": "aspect-square",
  "16/10": "aspect-[16/10]",
};

export function EditorialCard({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <article
      className={cn(
        "group flex flex-col border border-border bg-surface transition-colors duration-[var(--duration-base)] hover:border-border-strong",
        className
      )}
      {...props}
    >
      {children}
    </article>
  );
}

export function CardMedia({
  ratio = "4/5",
  className,
  children,
}: {
  ratio?: AspectRatio;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden border-b border-border bg-surface-muted",
        ASPECT_CLASSES[ratio],
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("flex flex-1 flex-col p-5", className)}>{children}</div>;
}
