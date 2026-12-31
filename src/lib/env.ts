import { z } from "zod";

const emptyToUndefined = (value: unknown) => {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  return value;
};

const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),

  // Database
  DATABASE_URL: optionalString,
  TEST_DATABASE_URL: optionalString,

  // Better Auth
  BETTER_AUTH_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(32, "BETTER_AUTH_SECRET minimal 32 karakter.").optional()
  ),
  BETTER_AUTH_URL: optionalUrl,

  // Worker & Cron
  WORKER_MODE: z.enum(["vps-worker", "vercel-cron"]).default("vps-worker"),
  CRON_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(16, "CRON_SECRET minimal 16 karakter.").optional()
  ),
  WORKER_POLL_INTERVAL_MS: z.coerce.number().int().min(10_000).max(3_600_000).default(60_000),

  // Midtrans Sandbox (Tahap 5)
  MIDTRANS_IS_PRODUCTION: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  MIDTRANS_SERVER_KEY: optionalString,
  MIDTRANS_CLIENT_KEY: optionalString,

  // Biteship Shipping (Tahap 5)
  BITESHIP_API_KEY: optionalString,
  BITESHIP_ORIGIN_POSTAL_CODE: optionalString,
  BITESHIP_ORIGIN_AREA_ID: optionalString,

  // Resend Email (Tahap 5/6)
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: optionalString,

  // Optional Redis
  REDIS_URL: optionalUrl,

  // Object Storage
  STORAGE_PROVIDER: z.enum(["s3", "cloudinary"]).default("s3"),
  S3_ENDPOINT: optionalUrl,
  S3_REGION: z.string().default("ap-southeast-1"),
  S3_BUCKET: optionalString,
  S3_ACCESS_KEY_ID: optionalString,
  S3_SECRET_ACCESS_KEY: optionalString,
  S3_PUBLIC_BASE_URL: optionalUrl,

  // Business & Security Defaults
  STOCK_RESERVATION_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  TOKEN_HASH_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(16, "TOKEN_HASH_SECRET minimal 16 karakter.").optional()
  ),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: optionalString,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Konfigurasi environment server tidak valid:\n${details}`);
  }
  return result.data;
}

export function validateProductionSecrets(env: ServerEnv): string[] {
  const missing: string[] = [];
  if (!env.DATABASE_URL) missing.push("DATABASE_URL");
  if (!env.BETTER_AUTH_SECRET) missing.push("BETTER_AUTH_SECRET");
  if (!env.BETTER_AUTH_URL) missing.push("BETTER_AUTH_URL");
  if (!env.CRON_SECRET) missing.push("CRON_SECRET");
  if (!env.TOKEN_HASH_SECRET) missing.push("TOKEN_HASH_SECRET");
  if (env.RESEND_API_KEY && !env.EMAIL_FROM) missing.push("EMAIL_FROM");
  return missing;
}

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = parseServerEnv(process.env);
  }
  return cachedServerEnv;
}

export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY,
  });
}

export function getIntegrationReadiness(env: ServerEnv = getServerEnv()) {
  return {
    database: Boolean(env.DATABASE_URL),
    auth: Boolean(env.BETTER_AUTH_SECRET && env.DATABASE_URL),
    midtrans: Boolean(env.MIDTRANS_SERVER_KEY && env.MIDTRANS_CLIENT_KEY),
    biteship: Boolean(env.BITESHIP_API_KEY && env.BITESHIP_ORIGIN_POSTAL_CODE),
    resend: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
    redis: Boolean(env.REDIS_URL),
    storage: Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY),
    cron: Boolean(env.CRON_SECRET),
  };
}
