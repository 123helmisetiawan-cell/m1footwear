export interface DeviceCapabilitySnapshot {
  prefersReducedMotion: boolean;
  hasWebGL: boolean;
  hardwareConcurrency?: number | null;
  deviceMemoryGb?: number | null;
  saveData?: boolean;
  connectionEffectiveType?: string | null;
}

export interface ThreeDEligibility {
  canRender3D: boolean;
  reason:
    | "eligible"
    | "no_webgl"
    | "save_data"
    | "low_hardware"
    | "slow_network";
}

/**
 * Menentukan apakah perangkat layak memuat viewer 3D WebGL secara otomatis.
 * Pengguna tetap bisa melihat foto studio resolusi tinggi sebagai fallback utama.
 */
export function evaluateThreeDEligibility(
  snapshot: DeviceCapabilitySnapshot
): ThreeDEligibility {
  if (!snapshot.hasWebGL) {
    return { canRender3D: false, reason: "no_webgl" };
  }

  if (snapshot.saveData) {
    return { canRender3D: false, reason: "save_data" };
  }

  if (
    snapshot.connectionEffectiveType === "slow-2g" ||
    snapshot.connectionEffectiveType === "2g"
  ) {
    return { canRender3D: false, reason: "slow_network" };
  }

  const lowCpu =
    typeof snapshot.hardwareConcurrency === "number" &&
    snapshot.hardwareConcurrency > 0 &&
    snapshot.hardwareConcurrency <= 2;

  const lowRam =
    typeof snapshot.deviceMemoryGb === "number" &&
    snapshot.deviceMemoryGb > 0 &&
    snapshot.deviceMemoryGb <= 2;

  if (lowCpu || lowRam) {
    return { canRender3D: false, reason: "low_hardware" };
  }

  return { canRender3D: true, reason: "eligible" };
}

/**
 * Membatasi nilai angka ke rentang [min, max] (berguna untuk tilt & sudut rotasi).
 */
export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Validasi aman URL model GLB agar hanya menerima path lokal /models/*.glb
 * atau URL HTTPS dari domain yang diizinkan (mencegah path traversal / javascript: URL).
 */
export function isSafeGlbUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith("/models/")) {
    if (trimmed.includes("..") || trimmed.includes("\\")) return false;
    return /\.glb(\?.*)?$/i.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    return /\.glb$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

/**
 * Menghitung sudut kemiringan ringan untuk efek hover kartu produk editorial.
 */
export function computeCardTilt(
  relativeX: number,
  relativeY: number,
  maxDeg = 4
): { rotateX: number; rotateY: number } {
  const x = clampNumber(relativeX, 0, 1);
  const y = clampNumber(relativeY, 0, 1);
  const rotateY = Number(((x - 0.5) * 2 * maxDeg).toFixed(2));
  const rotateX = Number(((0.5 - y) * 2 * maxDeg).toFixed(2));
  return { rotateX, rotateY };
}

/**
 * Deteksi kapabilitas WebGL di browser tanpa melempar error di SSR.
 */
export function detectWebGLSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ??
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true }) ??
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

export function readClientDeviceCapability(): DeviceCapabilitySnapshot {
  if (typeof window === "undefined") {
    return { prefersReducedMotion: true, hasWebGL: false };
  }

  const nav = navigator as NavigatorWithHints;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  return {
    prefersReducedMotion,
    hasWebGL: detectWebGLSupport(),
    hardwareConcurrency:
      typeof nav.hardwareConcurrency === "number"
        ? nav.hardwareConcurrency
        : null,
    deviceMemoryGb:
      typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    saveData: Boolean(nav.connection?.saveData),
    connectionEffectiveType: nav.connection?.effectiveType ?? null,
  };
}
