import { describe, expect, it } from "vitest";
import {
  clampNumber,
  computeCardTilt,
  evaluateThreeDEligibility,
  isSafeGlbUrl,
} from "@/lib/motion/preferences";

describe("motion & 3D preferences", () => {
  it("memvalidasi kelayakan perangkat untuk viewer 3D", () => {
    expect(
      evaluateThreeDEligibility({
        prefersReducedMotion: false,
        hasWebGL: true,
        hardwareConcurrency: 8,
        deviceMemoryGb: 8,
        saveData: false,
        connectionEffectiveType: "4g",
      })
    ).toEqual({ canRender3D: true, reason: "eligible" });

    expect(
      evaluateThreeDEligibility({
        prefersReducedMotion: false,
        hasWebGL: false,
      })
    ).toEqual({ canRender3D: false, reason: "no_webgl" });

    expect(
      evaluateThreeDEligibility({
        prefersReducedMotion: false,
        hasWebGL: true,
        saveData: true,
      })
    ).toEqual({ canRender3D: false, reason: "save_data" });

    expect(
      evaluateThreeDEligibility({
        prefersReducedMotion: false,
        hasWebGL: true,
        hardwareConcurrency: 2,
      })
    ).toEqual({ canRender3D: false, reason: "low_hardware" });

    expect(
      evaluateThreeDEligibility({
        prefersReducedMotion: false,
        hasWebGL: true,
        connectionEffectiveType: "2g",
      })
    ).toEqual({ canRender3D: false, reason: "slow_network" });
  });

  it("memvalidasi keamanan URL file GLB (cegah traversal & skema berbahaya)", () => {
    expect(isSafeGlbUrl("/models/m1-court-01-low.glb")).toBe(true);
    expect(isSafeGlbUrl("/models/m1-hero.glb?v=2")).toBe(true);
    expect(isSafeGlbUrl("https://cdn.example.com/models/shoe.glb")).toBe(true);

    expect(isSafeGlbUrl("/models/../secret.glb")).toBe(false);
    expect(isSafeGlbUrl("/models/shoe.png")).toBe(false);
    expect(isSafeGlbUrl("http://insecure.example.com/shoe.glb")).toBe(false);
    expect(isSafeGlbUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeGlbUrl("")).toBe(false);
    expect(isSafeGlbUrl(null)).toBe(false);
  });

  it("membatasi angka dan menghitung sudut tilt kartu secara simetris", () => {
    expect(clampNumber(10, 0, 5)).toBe(5);
    expect(clampNumber(-2, 0, 5)).toBe(0);
    expect(computeCardTilt(0.5, 0.5, 4)).toEqual({ rotateX: 0, rotateY: 0 });
    expect(computeCardTilt(1, 0, 4)).toEqual({ rotateX: 4, rotateY: 4 });
    expect(computeCardTilt(0, 1, 4)).toEqual({ rotateX: -4, rotateY: -4 });
  });
});
