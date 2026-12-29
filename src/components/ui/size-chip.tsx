import { cn } from "@/lib/cn";

export interface SizeChipProps {
  label: string;
  selected?: boolean;
  outOfStock?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Pemilih ukuran sepatu. Ukuran dengan stok 0 dinonaktifkan sesuai aturan bisnis M1.
 */
export function SizeChip({
  label,
  selected = false,
  outOfStock = false,
  onClick,
  className,
}: SizeChipProps) {
  return (
    <button
      type="button"
      disabled={outOfStock}
      aria-pressed={selected}
      aria-label={outOfStock ? `Ukuran ${label} habis` : `Pilih ukuran ${label}`}
      onClick={onClick}
      className={cn(
        "relative flex h-11 min-w-14 cursor-pointer items-center justify-center border px-3 text-xs font-medium tracking-[0.06em] transition-colors duration-[var(--duration-fast)]",
        selected
          ? "border-foreground bg-foreground text-inverse"
          : "border-border bg-surface text-foreground hover:border-border-strong",
        outOfStock &&
          "cursor-not-allowed border-border-muted bg-surface-muted/60 text-subtle line-through hover:border-border-muted",
        className
      )}
    >
      <span>{label}</span>
      {outOfStock ? <span className="sr-only"> (Habis)</span> : null}
    </button>
  );
}
