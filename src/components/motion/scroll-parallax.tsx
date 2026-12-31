"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/components/motion/use-device-preferences";
import { cn } from "@/lib/cn";

export function ScrollParallax({
  children,
  className,
  strength = 12,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (
      !element ||
      prefersReducedMotion ||
      !("IntersectionObserver" in window)
    ) {
      return;
    }

    const mobileQuery = window.matchMedia("(max-width: 767px)");
    let active = false;
    let frame = 0;

    const updatePosition = () => {
      frame = 0;
      if (!active) return;

      const bounds = element.getBoundingClientRect();
      const viewportCenter = window.innerHeight / 2;
      const range = viewportCenter + bounds.height / 2;
      const relativePosition =
        (bounds.top + bounds.height / 2 - viewportCenter) / range;
      const amount = Math.max(-1, Math.min(1, relativePosition));
      const movement = Math.round(amount * (mobileQuery.matches ? 5 : strength));

      element.style.setProperty("--m1-parallax-y", `${movement}px`);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updatePosition);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        active = Boolean(entry?.isIntersecting);
        if (active) {
          element.classList.add("m1-parallax-active");
          updatePosition();
          window.addEventListener("scroll", onScroll, { passive: true });
          window.addEventListener("resize", onScroll);
        } else {
          window.removeEventListener("scroll", onScroll);
          window.removeEventListener("resize", onScroll);
          element.classList.remove("m1-parallax-active");
          element.style.removeProperty("--m1-parallax-y");
        }
      },
      { rootMargin: "100px 0px", threshold: 0 }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      element.classList.remove("m1-parallax-active");
      element.style.removeProperty("--m1-parallax-y");
    };
  }, [prefersReducedMotion, strength]);

  return (
    <div ref={ref} className={cn("m1-parallax-media", className)}>
      {children}
    </div>
  );
}
