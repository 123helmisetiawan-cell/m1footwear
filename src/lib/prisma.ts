import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma-client/client";
import { getServerEnv } from "@/lib/env";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function buildMariaDbConfig(connectionString: string, connectionLimit: number) {
  let parsed: URL;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error(
      "Format DATABASE_URL tidak valid. Gunakan format mysql://user:password@localhost:3306/nama_database"
    );
  }

  if (parsed.protocol !== "mysql:" && parsed.protocol !== "mariadb:") {
    throw new Error(
      `Protokol DATABASE_URL "${parsed.protocol}" tidak didukung. Gunakan mysql:// atau mariadb://.`
    );
  }

  const database = parsed.pathname.replace(/^\/+/, "");
  if (!database) {
    throw new Error("Nama database pada DATABASE_URL belum diisi.");
  }

  return {
  host: parsed.hostname || "localhost",
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username || "root"),
  password: parsed.password
    ? decodeURIComponent(parsed.password)
    : undefined,
  database,
  connectionLimit,
  connectTimeout: 10000,
  acquireTimeout: 10000,
  initializationTimeout: 10000,
  allowPublicKeyRetrieval: true,
  ssl: true,
};
}

function createPrismaClient(): PrismaClient {
  const env = getServerEnv();
  const connectionString = env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL belum dikonfigurasi. Isi .env.local atau .env sebelum mengakses database."
    );
  }

  const adapter = new PrismaMariaDb(
    buildMariaDbConfig(connectionString, env.NODE_ENV === "production" ? 10 : 5)
  );
  return new PrismaClient({ adapter });
}

/**
 * Lazy singleton PrismaClient agar `next build` dan static analysis
 * tidak melempar error ketika DATABASE_URL belum diset pada environment build.
 */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}
