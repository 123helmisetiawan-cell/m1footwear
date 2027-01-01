# Arsitektur Sistem — M1 Footwear E-Commerce

Dokumen ini mendefinisikan fondasi arsitektur Tahap 1 untuk platform e-commerce sepatu **M1** (Indonesia, mata uang `IDR`, Bahasa Indonesia).

## 1. Prinsip & Prioritas

1. **Keamanan dan konsistensi data** — server selalu menjadi sumber kebenaran harga, stok, voucher, RBAC, dan transisi status pesanan.
2. **Performa** — Server Components sebagai default, Prisma tanpa Rust engine (v7) dengan driver adapter `pg`, dynamic import untuk 3D (Tahap 4), foto produk tampil lebih dulu sebelum GLB.
3. **Estetika Editorial Mewah** — background `#F4F1EA`, ink `#151515`, aksen Deep Oxblood `#6E262C`, tipografi serif + sans-serif modern.

## 2. Struktur Folder

```text
d:\TUGAS-WEB/
├── docs/
│   └── ARCHITECTURE.md          # Dokumentasi arsitektur & keputusan teknis
├── prisma/
│   ├── schema.prisma            # Schema database ternormalisasi (PostgreSQL)
│   └── seed.ts                  # Seed khusus development & testing (RBAC + data contoh)
├── prisma.config.ts             # Konfigurasi CLI Prisma 7
├── public/
│   ├── images/                  # Aset gambar lokal/fallback
│   └── models/                  # File GLB terkompresi (Draco/Meshopt) untuk viewer 3D
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...all]/route.ts          # Handler Better Auth
│   │   │   ├── health/route.ts                 # Endpoint healthcheck
│   │   │   └── internal/cron/
│   │   │       └── release-expired-reservations/route.ts  # HTTP trigger untuk job reservasi
│   │   ├── globals.css          # Design tokens Tailwind v4 & base style M1
│   │   ├── layout.tsx           # Root layout dengan metadata & font tokens
│   │   └── page.tsx             # Landing status fondasi Tahap 1 (sementara)
│   ├── generated/prisma/        # Prisma Client tergenerasi (gitignore)
│   ├── lib/
│   │   ├── auth.ts              # Konfigurasi Better Auth server + Prisma adapter + RBAC
│   │   ├── auth-client.ts       # Konfigurasi Better Auth client (inferAdditionalFields)
│   │   ├── currency.ts          # Format & validasi integer Rupiah (IDR)
│   │   ├── env.ts               # Validasi environment variables berbasis Zod
│   │   ├── logger.ts            # Structured JSON logger
│   │   ├── permissions.ts       # Matriks permission RBAC & guard server-side
│   │   ├── prisma.ts            # Singleton PrismaClient + PrismaPg pool
│   │   ├── security.ts          # Timing-safe compare, hashing token, origin check
│   │   └── worker/
│   │       ├── jobs.ts          # Registry background job (lintas VPS & Vercel)
│   │       └── index.ts         # Entrypoint worker standalone untuk VPS
│   └── modules/
│       └── orders/
│           └── state-machine.ts # Validasi transisi status pesanan & rekonsiliasi
└── tests/
    └── unit/                    # Unit test Vitest (env, RBAC, currency, state machine, security)
```

## 3. Strategi Database & Konsistensi

- **Seluruh harga disimpan sebagai integer Rupiah (`Int`)**, tidak pernah `Float`/`Decimal` di kalkulasi bisnis.
- **Stok dihitung per kombinasi unik `(productId, colorId, sizeId)`** melalui `ProductVariant` dan `Inventory`.
- **Snapshot transaksi (`OrderItem`)** menyimpan nama, slug, SKU, warna, ukuran, harga satuan, dan diskon pada saat pembelian agar histori tidak berubah saat katalog diedit.
- **Concurrency & Anti-Overselling**: checkout (Tahap 5) akan mengunci baris `Inventory` di dalam transaksi PostgreSQL (`SELECT ... FOR UPDATE`) sekaligus menjaga kolom `version` untuk optimistic check dan membuat `StockReservation` berumur **30 menit** (selaras dengan masa berlaku Midtrans).
- **Pembayaran Terlambat (Late Payment)**: jika webhook `settlement` masuk setelah reservasi kedaluwarsa, sistem mencoba mengalokasikan ulang stok di dalam transaksi; jika stok masih tersedia pesanan diproses (`DIPROSES_SETELAH_KEDALUWARSA`), jika habis pesanan ditandai `PERLU_REFUND`.
- **Guest Order Tracking**: tamu tidak perlu login; akses pesanan menggunakan token kriptografis yang dikirim ke email, sedangkan database hanya menyimpan hash SHA-256 HMAC (`guestAccessTokenHash`).

## 4. Worker & Penjadwalan Job

Logika job (mis. `releaseExpiredReservations`) ditulis sekali di `src/lib/worker/jobs.ts`:

- **Mode VPS (`WORKER_MODE=vps-worker`)**: jalankan proses long-running via `pnpm worker` (PM2/systemd/Docker) dengan interval `WORKER_POLL_INTERVAL_MS`.
- **Vercel Hobby**: jangan daftarkan job ini di `vercel.json`, karena paket Hobby hanya mendukung cron paling banyak sekali sehari. Reservasi pembayaran berumur 30 menit, jadi jalankan job kira-kira setiap 5 menit memakai worker VPS atau penjadwal eksternal yang memanggil `GET`/`POST /api/internal/cron/release-expired-reservations` dengan header `Authorization: Bearer <CRON_SECRET>`. Simpan secret sebagai rahasia di penjadwal, bukan di URL.
- Endpoint tetap tersedia dan memverifikasi `CRON_SECRET` secara timing-safe; konfigurasi `vercel.json` yang kosong mencegah Vercel mendaftarkan cron yang tidak didukung paket Hobby.

Setiap eksekusi job dicatat ke tabel `JobExecutionLog` untuk observabilitas.

## 5. Autentikasi & RBAC

- Menggunakan **Better Auth** dengan `@better-auth/prisma-adapter` (PostgreSQL).
- Password hashing menggunakan scrypt bawaan Better Auth.
- Cookie sesi: `HttpOnly`, `SameSite=Lax`, dan `Secure` pada mode produksi.
- Kolom `roleKey` diset `input: false` pada `additionalFields` sehingga klien tidak bisa melakukan privilege escalation saat registrasi atau update profil.
- Otorisasi server-side menggunakan tabel `Role`, `Permission`, dan `RolePermission` melalui helper di `src/lib/permissions.ts`.

## 6. Roadmap Integrasi Bertahap

- **Tahap 1 (Saat ini)**: Fondasi proyek, Prisma schema, Better Auth + RBAC, env validation, design tokens, dual-mode worker skeleton, unit test awal.
- **Tahap 2**: Design system lengkap, tipografi editorial, navigasi responsif, komponen UI reusable.
- **Tahap 3**: Beranda, katalog, pencarian, filter, sorting, detail produk, size guide.
- **Tahap 4**: Viewer 3D GLB, rotasi scroll GSAP, fallback gambar, reduced motion.
- **Tahap 5**: Cart, merge cart, wishlist, voucher, Biteship ongkir, checkout, reservasi stok 30 menit, Midtrans Sandbox & webhook idempoten.
- **Tahap 6**: Akun pelanggan, riwayat pesanan, tracking bertoken/resmi, notifikasi Resend, retur, review terverifikasi.
- **Tahap 7**: Admin dashboard, laporan penjualan, audit logs, CSV export.
- **Tahap 8**: Integration tests (PostgreSQL), E2E (Playwright), accessibility (axe-core), security & load tests (k6).
- **Tahap 9**: Staging, production deployment, monitoring, backup & recovery runbook.
