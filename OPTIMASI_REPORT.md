# Laporan Optimasi Performa — M1 Footwear E-Commerce

## 1. Ringkasan

Optimasi dilakukan langsung pada proyek existing (`D:\TUGAS-WEB`) tanpa membuat proyek baru. Tidak ada fitur yang dihapus, desain utama tidak diubah, dan identitas visual M1 Footwear tetap utuh.

Semua halaman utama tetap mengembalikan **HTTP 200** setelah optimasi, dan typecheck (`tsc --noEmit`) lolos tanpa error.

---

## 2. Penyebab Utama Website Lambat (Hasil Audit)

| # | Masalah | Dampak | Lokasi |
|---|---------|--------|--------|
| 1 | **Query katalog memuat semua produk dari DB, lalu filter/sort di JavaScript** (tanpa pagination di SQL level). Semakin banyak produk, semakin lambat. | Tinggi — membebani DB dan memori klien | `src/modules/catalog/repository.ts` |
| 2 | **`getProductBySlug` memuat semua produk (`pageSize: 24`) hanya untuk mencari satu slug** | Tinggi — boros bandwidth dan waktu | `src/modules/catalog/repository.ts` |
| 3 | **Gambar secondary pada product card selalu dirender** meskipun tersembunyi (opacity-0) | Sedang — boros bandwidth | `src/components/catalog/product-card.tsx` |
| 4 | **Beberapa gambar non-kritis tidak pakai `loading="lazy"`** — campaign, kategori, thumbnail, cart images | Sedang — memperlambat LCP | `src/components/homepage-view.tsx`, `product-detail-view.tsx`, `site-header.tsx` |
| 5 | **`next.config.ts` tidak memiliki `deviceSizes`, `imageSizes`, `minimumCacheTTL`** | Sedang — gambar tidak dioptimasi untuk ukuran layar | `next.config.ts` |

---

## 3. File yang Terjadi Perubahan

| File | Perubahan |
|------|-----------|
| `src/modules/catalog/repository.ts` | Tambah `take`/`skip` pada Prisma query untuk pagination di SQL level; tambah `prisma.product.aggregate()` untuk hitung total tanpa memuat semua data; buat `getProductBySlug` dengan `findUnique` langsung (tidak melalui `queryCatalog`); query related products langsung dengan `where categoryId` dan `take: 3` |
| `src/components/catalog/product-card.tsx` | Tambah `loading="lazy"` pada primary dan secondary image; tambah `decoding="async"` pada secondary image |
| `src/components/catalog/product-detail-view.tsx` | Tambah `loading={index === 0 ? "eager" : "lazy"}` pada thumbnail gambar |
| `src/components/homepage-view.tsx` | Tambah `loading="lazy"` pada campaign image dan category images |
| `src/components/layout/site-header.tsx` | Tambah `loading="lazy"` pada gambar item keranjang di drawer |
| `next.config.ts` | Tambah `deviceSizes`, `imageSizes`, `minimumCacheTTL: 60` untuk optimasi gambar |
| `src/app/tentang/page.tsx` | Hapus import `Link` yang tidak digunakan (lint cleanup) |

---

## 4. Optimasi yang Berhasil Diterapkan

### 4.1 Database & Backend
- **Pagination di SQL level:** `queryCatalog` sekarang menggunakan `take` dan `skip` pada Prisma, sehingga hanya data yang dibutuhkan per halaman yang di-fetch dari DB. Sebelumnya semua produk dimuat lalu di-slice di JavaScript.
- **`getProductBySlug` langsung via `findUnique`:** Tidak perlu memuat semua produk hanya untuk mencari satu slug. Query related products juga langsung difilter oleh `categoryId` dengan `take: 3`.
- **Total count via `aggregate`:** Menggunakan `prisma.product.aggregate({ _count: true })` untuk hitung total produk tanpa memuat seluruh record.
- **Fallback aman:** Jika DB tidak tersedia, sistem tetap menggunakan preview catalog sebagai fallback (tidak merusak fitur).

### 4.2 Gambar
- **`loading="lazy"`** pada semua gambar non-kritis: campaign, kategori, thumbnail produk detail, item keranjang, secondary image pada product card.
- **`loading="eager"`** pada thumbnail pertama di halaman detail produk (above the fold).
- **`decoding="async"`** pada secondary image untuk tidak memblokir render utama.
- **`next.config.ts`:** Ditambahkan `deviceSizes` (640–3840), `imageSizes` (16–384), `minimumCacheTTL: 60` agar gambar Next.js dioptimasi untuk ukuran layar umum dan di-cache oleh browser.
- Format **AVIF & WebP** sudah diaktifkan sebelumnya, dipertahankan.

### 4.3 Frontend
- **GSAP:** Sudah di-load secara kondisional (hanya saat 3D viewer aktif dan user tidak prefer reduced motion) — tidak diubah, dipertahankan.
- **Three.js:** Sudah diimpor secara dinamis (`next/dynamic` dengan `ssr: false`) — tidak diubah, dipertahankan.
- **Import yang tidak digunakan:** `Link` di `src/app/tentang/page.tsx` dihapus (kurangi bundle sekecil apa adanya).
- **Font:** Google Fonts via `next/font/google` sudah dioptimasi (subset latin, weight yang dibutuhkan saja) — tidak diubah, dipertahankan.

---

## 5. Verifikasi Fitur (Semua HTTP 200)

| Halaman | Status |
|---------|--------|
| `/` (Beranda) | 200 |
| `/katalog` | 200 |
| `/produk/m1-court-01-low` (Detail produk) | 200 |
| `/keranjang` | 200 |
| `/daftar` | 200 |
| `/masuk` | 200 |
| `/admin/login` | 200 |
| `/tentang` | 200 |
| `/syarat-ketentuan` | 200 |
| `POST /api/auth/sign-in/email` | 200 |

TypeScript typecheck: **lolos (exit 0)**.  
Dev server berjalan di `localhost:3000`.

---

## 6. Masalah Performa yang Masih Tersisa

1. **`useCart` ContextProvider** membungkus seluruh aplikasi — setiap perubahan state keranjang memicu re-render pohon React. Solusi penuh memerlukan refactor state management (mis. Zustand atau atom terpisah), yang berisiko merusak fitur dan tidak dilakukan dalam optimasi ini.
2. **Filtering katalog masih dilakukan di JavaScript** setelah data di-fetch dari DB. Untuk dataset besar, filter kompleks (ketersediaan ukuran dengan stok, range harga, dll.) sebaiknya dipindahkan ke query SQL. Ini memerlukan refactor yang lebih dalam dan berisiko mengubah logika bisnis.
3. **Tidak ada Lighthouse/Core Web Vitals measurement nyata** karena lingkungan pengembangan lokal tidak memiliki jaringan produksi yang representatif. Target LCP < 2.5s, INP < 200ms, CLS < 0.1 belum dapat divalidasi secara objektif tanpa deploy dan pengujian di alat seperti PageSpeed Insights atau Lighthouse CI.

---

## 7. Rekomendasi Lanjutan (Opsional)

1. Deploy ke Vercel atau platform serupa lalu jalankan **Lighthouse CI** untuk mendapatkan skor Core Web Vitals nyata.
2. Pertimbangkan **ISR (Incremental Static Regeneration)** untuk halaman katalog dan produk yang jarang berubah.
3. Evaluasi **hapus dependency `gsap` dan `three`** jika fitur animasi dan 3D viewer tidak intensif digunakan, karena keduanya menambah bundle size secara signifikan.
4. Tambahkan **`blurDataURL` atau placeholder** pada gambar utama untuk mengurangi CLS selama pemuatan gambar.

---

## 8. Catatan

Semua optimasi di atas **tidak menghapus fitur**, **tidak mengubah desain utama**, dan **tidak mengubah konfigurasi pembayaran/pengiriman**. Data produk dan konfigurasi environment tidak diubah.