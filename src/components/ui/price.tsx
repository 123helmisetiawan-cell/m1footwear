import { formatIdr } from "@/lib/currency";
import { cn } from "@/lib/cn";

export interface PriceProps {
  amountIdr: number;
  compareAtIdr?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-xl md:text-2xl font-serif",
};

export function Price({
  amountIdr,
  compareAtIdr,
  size = "md",
  className,
}: PriceProps) {
  const hasCompare =
    typeof compareAtIdr === "number" && compareAtIdr > amountIdr;

  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-2 tabular-nums", className)}>
      <span className={cn("font-medium text-foreground", SIZE_CLASSES[size])}>
        {formatIdr(amountIdr)}
      </span>
      {hasCompare ? (
        <span className="text-xs text-subtle line-through">
          <span className="sr-only">Harga semula </span>
          {formatIdr(compareAtIdr)}
        </span>
      ) : null}
    </span>
  );
}
