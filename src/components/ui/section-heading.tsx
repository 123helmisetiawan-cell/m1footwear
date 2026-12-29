import Link from "next/link";
import { cn } from "@/lib/cn";
import { ArrowRightIcon } from "@/components/ui/icons";

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  lead?: string;
  action?: {
    label: string;
    href: string;
  };
  as?: "h1" | "h2" | "h3";
  align?: "split" | "left";
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  lead,
  action,
  as: HeadingTag = "h2",
  align = "split",
  className,
}: SectionHeadingProps) {
  const headingSize =
    HeadingTag === "h1"
      ? "text-[length:var(--text-h1)] leading-[1.06]"
      : HeadingTag === "h2"
        ? "text-[length:var(--text-h2)] leading-[1.1]"
        : "text-[length:var(--text-h3)] leading-[1.2]";

  return (
    <header
      className={cn(
        "border-b border-border pb-6",
        align === "split" &&
          "flex flex-col gap-5 md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="text-[11px] font-semibold tracking-[0.22em] text-accent uppercase">
            {eyebrow}
          </p>
        ) : null}
        <HeadingTag
          className={cn(
            "mt-2 font-serif font-medium tracking-tight text-foreground",
            headingSize
          )}
        >
          {title}
        </HeadingTag>
        {lead ? (
          <p className="mt-3 text-sm leading-relaxed text-muted md:text-[15px]">
            {lead}
          </p>
        ) : null}
      </div>

      {action ? (
        <Link
          href={action.href}
          className="editorial-link self-start text-xs font-medium tracking-[0.14em] text-foreground uppercase hover:text-accent md:self-end"
        >
          <span>{action.label}</span>
          <ArrowRightIcon width={14} height={14} />
        </Link>
      ) : null}
    </header>
  );
}
