import { Prisma } from "@/generated/prisma-client/client";

const DATABASE_UNAVAILABLE_CODES = new Set([
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
  "P2037",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (DATABASE_UNAVAILABLE_CODES.has(error.code)) return true;
  if (error.code !== "P2039" || !isRecord(error.meta)) return false;

  const adapterError = error.meta.driverAdapterError;
  if (!isRecord(adapterError) || !isRecord(adapterError.cause)) return false;

  const cause = adapterError.cause;
  return String(cause.originalCode ?? cause.code) === "45028";
}
