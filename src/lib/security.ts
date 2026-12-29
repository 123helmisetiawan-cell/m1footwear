import crypto from "node:crypto";

/**
 * Perbandingan string konstan waktu (mencegah timing attack untuk secret/token).
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Membuat token kriptografis acak (mis. untuk tautan tracking pesanan tamu).
 */
export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/**
 * Menghasilkan hash HMAC-SHA256 deterministik agar DB tidak pernah menyimpan token plaintext.
 */
export function hashOpaqueToken(token: string, secret: string): string {
  if (!secret || secret.length < 16) {
    throw new Error("TOKEN_HASH_SECRET minimal 16 karakter.");
  }
  return crypto.createHmac("sha256", secret).update(token, "utf8").digest("hex");
}

/**
 * Verifikasi Bearer CRON_SECRET untuk endpoint internal cron Vercel/VPS.
 */
export function verifyCronAuthorization(
  authorizationHeader: string | null,
  expectedSecret: string | undefined
): boolean {
  if (!authorizationHeader || !expectedSecret || expectedSecret.length < 16) {
    return false;
  }
  const prefix = "Bearer ";
  if (!authorizationHeader.startsWith(prefix)) {
    return false;
  }
  const provided = authorizationHeader.slice(prefix.length).trim();
  if (!provided) {
    return false;
  }
  return timingSafeEqualString(provided, expectedSecret);
}

/**
 * Sanitasi email sederhana ke lowercase ter-trim untuk lookup konsisten.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
