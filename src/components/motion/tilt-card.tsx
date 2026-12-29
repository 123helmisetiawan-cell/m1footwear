"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { useReducedMotion } from "@/components/motion/use-device-preferences";
import { cn } from "@/lib/cn";
import { computeCardTilt } from "@/lib/motion/preferences";

/**
 * Efek tilt sangat halus pada kartu produk editorial (desktop pointer).
 * Otomatis nonaktif bila pengguna mengaktifkan prefers-reduced-motion.
 */
export function TiltCardFrame({
  children,
  className,
  maxDeg = 3.2,
}: {
  children: ReactNode;
  className?: string;
  maxDeg?: number;
}) {
  const prefersReducedMotion = useReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const relX = (event.clientX - rect.left) / rect.width;
    const relY = (event.clientY - rect.top) / rect.height;
    const { rotateX, rotateY } = computeCardTilt(relX, relY, maxDeg);
    event.currentTarget.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
  };

  const resetTransform = () => {
    if (frameRef.current) {
      frameRef.current.style.transform =
        "perspective(1000px) rotateX(0deg) rotateY(0deg)";
    }
  };

  return (
    <div
      ref={frameRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTransform}
      className={cn("m1-tilt-card h-full", className)}
    >
      {children}
    </div>
  );
}
