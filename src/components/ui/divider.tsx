import { cn } from "@/lib/cn";

export function HairlineDivider({
  label,
  className,
}: {
  label?: string;
  className?: string;
}) {
  if (!label) {
    return <hr className={cn("border-0 border-t border-border", className)} />;
  }

  return (
    <div className={cn("flex items-center gap-4", className)}>
      <span className="h-px flex-1 bg-border" aria-hidden="true" />
      <span className="text-[11px] font-medium tracking-[0.2em] text-subtle uppercase">
        {label}
      </span>
      <span className="h-px flex-1 bg-border" aria-hidden="true" />
    </div>
  );
}
