"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/components/motion/use-device-preferences";
import { cn } from "@/lib/cn";

export function GsapReveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion || !("IntersectionObserver" in window)) {
      return;
    }

    if (element.getBoundingClientRect().top > window.innerHeight) {
      element.classList.add("m1-reveal-pending");
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        element.classList.remove("m1-reveal-pending");
        element.classList.add("m1-reveal-visible");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -5% 0px", threshold: 0.12 }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  return (
    <div ref={ref} className={cn("m1-reveal", className)}>
      {children}
    </div>
  );
}
