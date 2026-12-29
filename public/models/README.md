# Folder Model 3D (GLB) — M1 Footwear

Letakkan file model sepatu 3D dalam format **`.glb`** terkompresi di direktori ini.

> **Penting:** Platform M1 **tidak pernah** membuat sepatu dari bentuk primitif Three.js (kubus/silinder/bola). Jika file `.glb` belum tersedia untuk suatu produk, sistem otomatis menampilkan foto studio resolusi tinggi sebagai tampilan utama (*photo-first*).

## Persyaratan Aset GLB

1. **Format**: Binary glTF 2.0 (`.glb`).
2. **Kompresi**: **Draco** atau **Meshopt** direkomendasikan agar ukuran file tetap ringan (< 4 MB, ideal 1–2.5 MB).
   - Decoder Draco otomatis diambil dari CDN resmi `gstatic` (`useGLTF(..., true)`).
   - Decoder Meshopt didukung melalui konfigurasi `GLTFLoader` bila file memakai ekstensi `EXT_meshopt_compression`.
3. **Orientasi & Skala**:
   - Sumbu `+Y` menghadap atas, bagian depan sepatu menghadap `+Z` atau `+X`.
   - Model otomatis dipusatkan dan diskalakan di viewer studio menggunakan `<Center>` / bounding box.
4. **Pergantian Warna (Opsional)**:
   - Agar pemilih warna dapat mewarnai bagian upper sepatu secara presisi tanpa mengubah outsole/tali, beri nama material yang mengandung salah satu kata kunci:
     - `upper`
     - `primary`
     - `body`
     - `leather`
     - `suede`
     - `accent`
5. **Penamaan File yang Disarankan**:
   - Hero umum (opsional): `/public/models/m1-hero.glb`
   - Per produk: `/public/models/<slug-produk>.glb` (contoh: `m1-court-01-low.glb`)
   - Atau daftarkan path/URL CDN ke tabel `ProductModel3D` (`glbUrl`) di PostgreSQL.

## Performa & Aksesibilitas

- Foto produk selalu dirender lebih dulu (*photo-first* demi LCP ≤ 2,5 detik).
- Viewer 3D di-import secara dinamis (`next/dynamic`, `ssr: false`).
- Perangkat ber-hardware rendah, mode Save-Data, jaringan 2G, atau tanpa WebGL otomatis tetap menggunakan foto produk.
- Pengguna dapat mengontrol rotasi dan zoom melalui **mouse, touch, maupun keyboard** (`←` / `→` putar, `+` / `-` zoom, `R` reset).
- Hormati `prefers-reduced-motion` (rotasi scroll/auto-rotate dimatikan secara otomatis).
