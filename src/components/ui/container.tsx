import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ContainerProps {
  as?: ElementType;
  size?: "narrow" | "default" | "wide";
  className?: string;
  children: ReactNode;
}

const SIZE_CLASSES = {
  narrow: "max-w-4xl",
  default: "max-w-[90rem]",
  wide: "max-w-[100rem]",
};

export function Container({
  as: Component = "div",
  size = "default",
  className,
  children,
}: ContainerProps) {
  return (
    <Component
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-10",
        SIZE_CLASSES[size],
        className
      )}
    >
      {children}
    </Component>
  );
}
