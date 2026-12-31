import { describe, expect, it } from "vitest";
import {
  getIntegrationReadiness,
  parseServerEnv,
  validateProductionSecrets,
} from "@/lib/env";

describe("env validation", () => {
  it("mengisi nilai default aman saat variabel opsional kosong", () => {
    const env = parseServerEnv({
      NODE_ENV: "development",
      DATABASE_URL: "",
      MIDTRANS_SERVER_KEY: "",
    });
    expect(env.WORKER_MODE).toBe("vps-worker");
    expect(env.STOCK_RESERVATION_TTL_MINUTES).toBe(30);
    expect(env.MIDTRANS_IS_PRODUCTION).toBe(false);
    expect(env.DATABASE_URL).toBeUndefined();
  });

  it("menolak BETTER_AUTH_SECRET yang terlalu pendek", () => {
    expect(() =>
      parseServerEnv({
        BETTER_AUTH_SECRET: "pendek",
      })
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("mendeteksi secret produksi yang belum lengkap", () => {
    const env = parseServerEnv({ NODE_ENV: "production" });
    const missing = validateProductionSecrets(env);
    expect(missing).toEqual([
      "DATABASE_URL",
      "BETTER_AUTH_SECRET",
      "BETTER_AUTH_URL",
      "CRON_SECRET",
      "TOKEN_HASH_SECRET",
    ]);
  });

  it("melaporkan kesiapan integrasi secara akurat", () => {
    const env = parseServerEnv({
      DATABASE_URL: "mysql://u:p@localhost:3306/m1",
      BETTER_AUTH_SECRET: "a".repeat(32),
      RESEND_API_KEY: "resend-test-key",
      EMAIL_FROM: "M1 Footwear <orders@m1.example>",
    });
    const readiness = getIntegrationReadiness(env);
    expect(readiness.database).toBe(true);
    expect(readiness.auth).toBe(true);
    expect(readiness.midtrans).toBe(false);
    expect(readiness.biteship).toBe(false);
    expect(readiness.resend).toBe(true);
  });

  it("tidak menganggap Resend siap tanpa alamat pengirim yang dikonfigurasi", () => {
    const env = parseServerEnv({
      NODE_ENV: "production",
      RESEND_API_KEY: "resend-test-key",
    });

    expect(getIntegrationReadiness(env).resend).toBe(false);
    expect(validateProductionSecrets(env)).toContain("EMAIL_FROM");
  });
});
