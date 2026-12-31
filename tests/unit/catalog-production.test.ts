import { afterEach, describe, expect, it, vi } from "vitest";
import { queryCatalog } from "@/modules/catalog/repository";

describe("production catalog fallback", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("does not return preview products when the production database is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "");

    await expect(queryCatalog()).rejects.toThrow(
      "Katalog tidak tersedia karena DATABASE_URL belum dikonfigurasi."
    );
  });
});
