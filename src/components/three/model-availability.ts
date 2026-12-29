import fs from "node:fs";
import path from "node:path";
import { isSafeGlbUrl } from "@/lib/motion/preferences";

const MODELS_DIR = path.resolve(process.cwd(), "public", "models");

/**
 * Memeriksa apakah file GLB lokal benar-benar tersedia di /public/models.
 * Mencegah request 404 yang tidak perlu pada viewer 3D photo-first.
 */
export function resolveAvailableModelUrl(
  candidateUrl: string | null | undefined
): string | null {
  if (!isSafeGlbUrl(candidateUrl)) {
    return null;
  }

  const trimmed = candidateUrl!.trim();

  if (trimmed.startsWith("/models/")) {
    const cleanRelative = trimmed.split("?")[0]!.replace(/^\/models\//, "");
    const resolved = path.resolve(MODELS_DIR, cleanRelative);

    // Pastikan tetap berada di dalam public/models (cegah path traversal)
    if (!resolved.startsWith(MODELS_DIR + path.sep)) {
      return null;
    }

    return fs.existsSync(resolved) ? trimmed : null;
  }

  // Untuk URL HTTPS eksternal (mis. S3 / Cloudinary) yang lolos validasi
  return trimmed;
}

/**
 * Mengembalikan daftar seluruh file GLB yang saat ini ada di /public/models.
 */
export function listLocalGlbModels(): string[] {
  try {
    if (!fs.existsSync(MODELS_DIR)) return [];
    return fs
      .readdirSync(MODELS_DIR)
      .filter((name) => name.toLowerCase().endsWith(".glb"))
      .sort()
      .map((name) => `/models/${name}`);
  } catch {
    return [];
  }
}
