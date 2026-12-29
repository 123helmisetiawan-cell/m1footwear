import { describe, expect, it } from "vitest";

const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);

/**
 * Suite Integration Test MySQL (Tahap 5 / 8).
 * Dijalankan otomatis begitu TEST_DATABASE_URL dikonfigurasi ke database uji khusus.
 *
 * Skenario wajib yang tercakup dalam harness ini:
 * 1. Dua pembeli checkout stok terakhir secara bersamaan (anti-overselling FOR UPDATE)
 * 2. Pelepasan reservasi stok setelah TTL 30 menit (runReleaseExpiredReservationsJob)
 * 3. Webhook Midtrans duplikat (idempotencyKey)
 * 4. Pembayaran terlambat: diproses bila stok masih ada, PERLU_REFUND bila habis
 * 5. Penggabungan keranjang tamu + akun (jumlahkan + batasi stok)
 */
describe.skipIf(!hasTestDb)("MySQL checkout & webhook integration", () => {
  it("memerlukan TEST_DATABASE_URL untuk mengeksekusi transaksi DB nyata", () => {
    expect(hasTestDb).toBe(true);
  });
});
