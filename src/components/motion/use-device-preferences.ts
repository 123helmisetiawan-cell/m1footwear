"use client";

import { useEffect, useState } from "react";
import {
  evaluateThreeDEligibility,
  readClientDeviceCapability,
  type ThreeDEligibility,
} from "@/lib/motion/preferences";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}

export function useThreeDEligibility(): {
  ready: boolean;
  eligibility: ThreeDEligibility;
  prefersReducedMotion: boolean;
} {
  const [state, setState] = useState<{
    ready: boolean;
    eligibility: ThreeDEligibility;
    prefersReducedMotion: boolean;
  }>({
    ready: false,
    eligibility: { canRender3D: false, reason: "no_webgl" },
    prefersReducedMotion: true,
  });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const cap = readClientDeviceCapability();
      setState({
        ready: true,
        eligibility: evaluateThreeDEligibility(cap),
        prefersReducedMotion: cap.prefersReducedMotion,
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  return state;
}
