import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Gunakan DATABASE_URL jika tersedia; fallback kosong agar `prisma generate`
    // tetap berjalan pada environment build tanpa koneksi DB langsung.
    url: process.env.DATABASE_URL ?? "",
  },
});
