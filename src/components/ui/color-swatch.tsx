import { cn } from "@/lib/cn";

export interface ColorSwatchProps {
  name: string;
  hexCode: string;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

export function ColorSwatch({
  name,
  hexCode,
  selected = false,
  disabled = false,
  onClick,
  className,
}: ColorSwatchProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`Warna ${name}${selected ? " (terpilih)" : ""}`}
      title={name}
      onClick={onClick}
      className={cn(
        "flex h-9 w-9 cursor-pointer items-center justify-center border transition-colors duration-[var(--duration-fast)]",
        selected
          ? "border-border-strong"
          : "border-border hover:border-foreground/60",
        disabled && "cursor-not-allowed opacity-40",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="h-6 w-6 border border-foreground/15"
        style={{ backgroundColor: hexCode }}
      />
    </button>
  );
}
