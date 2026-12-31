# Audit Arsitektur Lama MI Footwear

Tanggal audit: 30 Desember 2026

Audit Tahap 1 memetakan implementasi yang ada. Tidak ada kode aplikasi lama,
skema, data, atau konfigurasi rahasia yang diubah.

## Ringkasan teknologi

- Aplikasi saat ini adalah Next.js 16 App Router, React 19, TypeScript, dan
  Tailwind CSS 4. React Server Components dipakai untuk halaman yang membaca
  katalog; komponen client menangani interaksi.
- Tampilan berada di `src/app`, `src/components`, `src/app/globals.css`, dan
  `public`. Font menggunakan `next/font`; animasi memakai GSAP; viewer produk
  menggunakan Three.js dan React Three Fiber.
- API dan halaman berjalan dalam aplikasi Next yang sama. Backend tersusun dari
  route handlers di `src/app/api`, service/domain modules di `src/modules`,
  serta helper di `src/lib`.
- Database menggunakan MySQL/MariaDB melalui Prisma 7 dan
  `@prisma/adapter-mariadb`. Validasi request menggunakan Zod.
- Autentikasi memakai Better Auth dengan Prisma adapter. Pengujian memakai
  Vitest; Playwright dan axe-core tercantum sebagai dependensi.
- PHP 8.2.12 dan Composer 2.8.12 tersedia di mesin ini. Pada saat audit,
  aplikasi lama belum memiliki `composer.json`, `artisan`, atau struktur
  Laravel; skeleton terpisah kini tersedia di `laravel/`.

## Halaman, komponen, dan route

Terdapat 27 halaman UI: beranda, katalog, detail produk, keranjang, checkout,
wishlist, akun dan riwayat pesanan, pelacakan/detail pesanan, login/registrasi
dan pemulihan kata sandi, admin, design system, panduan ukuran, FAQ, serta
halaman kebijakan/informasi.

Komponen reusable dikelompokkan ke layout/navigation, katalog, cart, checkout,
wishlist, admin, motion/3D, dan UI. Header, navigasi mobile, footer, token
warna/tipografi, gambar lokal, serta layout responsif sudah berada di frontend
React yang ada dan harus dipertahankan jika frontend dipindahkan.

Ada 29 API route handlers, meliputi:

- autentikasi Better Auth;
- admin: dashboard/laporan, katalog, produk, gambar, dan sesi;
- pencarian, katalog, keranjang, penggabungan cart, dan wishlist;
- checkout, pesanan, pembatalan, detail/tracking, serta webhook pembayaran;
- estimasi pengiriman, validasi voucher, retur, ulasan, notifikasi stok ulang,
  newsletter, health, dan job reservasi kedaluwarsa.

## Data dan relasi

`prisma/schema.prisma` mendefinisikan 44 model dan 24 enum; migrasi SQL awal
`prisma/migrations/20261227000000_init/migration.sql` membuat 44 tabel.
Kelompok tabelnya:

- akun dan otorisasi: `user`, `session`, `account`, `verification`, `role`,
  `permission`, `role_permission`, profil dan log admin;
- katalog/stok: kategori, warna, ukuran, produk, gambar/model 3D, varian,
  inventory, pergerakan inventory, dan reservasi;
- belanja/transaksi: cart, wishlist, voucher, order, item/snapshot, riwayat
  status, payment, webhook, shipment;
- layanan/operasional: review, retur, CMS, tiket support, restock, notifikasi,
  newsletter, analytics, audit log, pengaturan toko, dan job log.

Relasi menggunakan foreign key, unique constraint, dan aturan hapus eksplisit.
Harga disimpan sebagai integer Rupiah; item pesanan menyimpan snapshot agar
riwayat transaksi tidak berubah ketika katalog diedit.

Koneksi database yang digunakan aplikasi saat ini gagal memperoleh koneksi
MariaDB (`45028`, Prisma `P2039`). Karena itu, audit ini **tidak dapat
memastikan** tabel/data aktual, status migrasi pada server database, jumlah
record, atau ketersediaan backup. File `.env` tidak dibaca atau ditampilkan.
Tidak ada migrasi atau backup yang dijalankan.

## Fitur dan aturan yang ditemukan

- Better Auth menyediakan email/password, session tujuh hari, reset password,
  dan role/permission server-side. Guest cart menggunakan cookie token acak
  yang hash-nya disimpan; cart dapat digabung ke akun saat login. Wishlist
  memerlukan sesi.
- Katalog memakai database bila tersedia dan memiliki fallback katalog
  pratinjau. Fallback tersebut bukan pengganti data transaksi persisten.
- Checkout saat ini menerima pesanan tamu, meminta tarif Biteship, menghitung
  total di server, mengunci baris inventory dalam transaksi MySQL, dan membuat
  reservasi stok dengan TTL konfigurabel (default 30 menit).
- Provider pembayaran di schema saat ini hanya `MIDTRANS`. Checkout dapat
  membuat Midtrans Snap; webhook memverifikasi signature dan idempotensi.
  Tidak ditemukan implementasi Mock Payment atau COD.
- Worker/cron melepaskan reservasi yang kedaluwarsa. Admin memakai RBAC dan
  memiliki endpoint untuk operasi katalog, inventory, pesanan, voucher,
  pelanggan, review, dan pengaturan.

## Risiko dan prasyarat sebelum migrasi

1. `docs/ARCHITECTURE.md` tidak lagi sesuai dengan kode: dokumen itu menyebut
   PostgreSQL/PrismaPg, sedangkan konfigurasi dan schema aktif menggunakan
   MySQL/MariaDB.
2. Aturan pada prompt sebelumnya belum sama dengan implementasi: kode
   mengizinkan checkout tamu, memakai ongkir Biteship, reservasi 30 menit, dan
   memiliki integrasi Midtrans; aturan yang pernah diminta menyebut checkout
   wajib login, ongkir flat, retry 24 jam, dan Mock Payment/COD. Perbedaan ini
   perlu diputuskan sebelum porting checkout agar migrasi tidak diam-diam
   mengubah perilaku yang dianggap sebagai sumber kebenaran.
3. Password dan session Better Auth tidak otomatis kompatibel dengan autentikasi
   session Laravel. Format hash password harus dipertahankan/diverifikasi dan
   strategi sesi atau login ulang harus disepakati sebelum migrasi auth.
4. Database harus dapat dijangkau dan backup terverifikasi sebelum migrasi atau
   konversi data. Jangan jalankan seed development pada data produksi.
5. Frontend memakai banyak API Next.js (App Router, Server Components,
   `next/link`, `next/image`, metadata, dan route handlers). Mempertahankan
   markup/CSS saja belum cukup untuk mempertahankan perilaku; setiap batas
   server/client dan URL perlu dipetakan saat porting.

## Rekomendasi urutan

Untuk memenuhi Laravel sebagai pemilik routing/backend sambil menjaga React,
opsi yang layak dievaluasi adalah Laravel + React melalui Vite/Inertia, dengan
markup, class CSS, token desain, dan aset lama dipindahkan tanpa redesign.
Namun komponen khusus Next tetap perlu dipetakan ulang. Alternatif
mempertahankan Next sebagai frontend dan Laravel sebagai API lebih kecil
risikonya untuk tampilan, tetapi menjadikan aplikasi dua runtime dan tidak
memindahkan seluruh routing ke Laravel.

## Status setelah Tahap 2

Setelah persetujuan pengguna memilih Laravel + React melalui Inertia/Vite,
branch `feature/laravel-migration` dibuat dan skeleton Laravel 12.78.0
ditambahkan di `laravel/`. Proyek Next tetap berada di root dan tidak dihapus
atau diubah oleh scaffolding. Inertia dan pemindahan UI belum dikerjakan;
integrasi React direncanakan pada tahap frontend.

Scaffold dibuat dengan skrip pascapembuatan Composer dinonaktifkan agar tidak
menjalankan migrasi otomatis. `.env` lokal Laravel dibuat dari template dengan
APP_KEY development; file ini diabaikan Git. Tidak ada migrasi, seed, atau
koneksi ke database lama.

Verifikasi scaffold:

- `php artisan --version` dan `php artisan route:list` — berhasil; framework
  terdeteksi sebagai Laravel 12.78.0 dan route dasar terdaftar.
- `php artisan test` — lulus, 2 tes / 2 assertions setelah APP_KEY lokal dibuat.
- Migrasi/database lama — belum dijalankan; database masih belum dapat
  dijangkau dan backup belum diverifikasi.

Semua implementasi lama harus tetap dipertahankan sampai penggantinya terbukti
berfungsi.

## Status setelah Tahap 3 (persiapan offline)

- Dibuat 44 model Eloquent di `laravel/app/Models`, dengan 116 relasi yang
  dipetakan dari Prisma, primary key string, nama tabel/kolom camelCase,
  casts tipe data, dan atribut guarded secara default.
- `laravel/database/schema/legacy-mysql.sql` adalah salinan skema SQL awal yang
  ada. Migration Laravel `2026_12_30_000000_create_m1_legacy_schema.php`
  memeriksa driver MySQL, jumlah 44 tabel/102 statement, dan menolak berjalan
  jika salah satu tabel M1 sudah ada. `down()` sengaja menolak rollback
  destruktif.
- Migration hanya dapat membentuk database M1 yang kosong. Untuk memakai
  database lama, struktur aktual harus diverifikasi dan migration tidak boleh
  dijalankan begitu saja. Tiga migration bawaan Laravel untuk tabel `users`,
  `cache`, dan `jobs` dihapus agar tidak membuat tabel template yang tidak ada
  pada schema lama.
- Migration, seed, impor data, dan koneksi ke database lama **belum dijalankan**.
  Isi DB/backup tetap tidak terverifikasi karena koneksi MariaDB gagal.

Verifikasi Tahap 3:

- `php artisan test` — lulus, 5 tes / 146 assertions.
- `php -l` pada 44 model, file migration, dan tes — lulus.
- `composer validate --strict` — manifest dan lock valid.
- Penerapan migration pada MySQL serta kecocokan data aktual — **BELUM DIUJI**.

## Status setelah Tahap 4 (business services)

Business service yang dapat dipisahkan dari Next route handlers sudah dipetakan
ke `laravel/app/Services`, mencakup katalog/filter/pencarian, keranjang dan
penggabungan cart tamu, kalkulasi checkout Rupiah, voucher, lifecycle dan akses
pesanan, reservasi/kedaluwarsa stok, wishlist, Midtrans/webhook, Biteship, serta
email transaksional. Penulisan model memakai assignment eksplisit karena model
legacy dijaga dari mass assignment. Error bisnis/integrasi membawa kode dan
status HTTP untuk dipetakan controller pada Tahap 5.

Aturan yang dipertahankan mengikuti perilaku repository: checkout tamu tetap
didukung, ongkir tetap dari Biteship, reservasi mengikuti TTL konfigurasi, dan
pembayaran tetap Midtrans. Mock Payment, COD, tarif flat, dan aturan checkout
wajib login tidak ditambahkan. Katalog Laravel memakai data database; data
pratinjau Next tetap tidak diimpor sebagai data bisnis/seed.

Service sudah disiapkan tetapi belum dihubungkan ke Laravel routes/controllers.
Pemindahan 29 API routes, autentikasi Better Auth/RBAC, serta operasi yang saat
ini tertanam langsung pada route (termasuk admin, retur, ulasan, dan restock)
tetap menunggu Tahap 5. Karena itu, Laravel belum menjadi aplikasi yang dapat
menggantikan Next secara end-to-end. Implementasi Next dan aset frontend tidak
dihapus atau diubah pada tahap ini.

Verifikasi Tahap 4:

- `cd laravel; php artisan test` — lulus, 14 tes / 187 assertions; termasuk
  aturan domain, filter katalog, pemetaan model, serta fake HTTP untuk
  Midtrans/Biteship/Resend.
- `php -l` pada seluruh file PHP aplikasi, migration, dan tes — lulus (76 file).
- `composer validate --strict` — lulus.
- `pnpm exec vitest run tests/unit/cart-merge.test.ts tests/unit/checkout-pricing.test.ts tests/unit/voucher.test.ts tests/unit/state-machine.test.ts tests/unit/order-access.test.ts tests/unit/midtrans-webhook.test.ts tests/unit/catalog-filter.test.ts`
  — lulus, 7 file / 22 tes pada implementasi Next yang dipertahankan.
- `php artisan route:list` — berhasil, tetapi hanya route scaffold Laravel;
  route bisnis belum dibuat.
- Uji transaksi checkout, reservasi stok, pembatalan, job expiry, dan webhook
  terhadap MySQL/MariaDB — **BELUM DIUJI** karena database tidak dapat
  dijangkau dan backup belum diverifikasi. Tidak ada koneksi, migration, seed,
  atau perubahan data yang dilakukan.

## Status Tahap 5 (jeda kompatibilitas autentikasi)

Verifikasi offline Better Auth scrypt dengan implementasi PHP murni menghasilkan
hash yang sama persis untuk vektor uji lintas-runtime (password `M1-Test-password`,
salt `0123456789abcdef0123456789abcdef`, N=16384, r=16, p=1, panjang 64 byte).
Namun, satu derivasi memerlukan 18,57 detik dan penggunaan memori puncak sekitar
46 MiB pada lingkungan ini. Kinerja tersebut tidak layak untuk jalur login
produksi dan dapat menahan worker PHP.

Atas persetujuan pengguna, port autentikasi dan route Tahap 5 dijeda sampai
tersedia verifier scrypt native yang kompatibel dan telah diuji kinerjanya.
Dependensi `vinsaj9/scrypt` yang dievaluasi telah dihapus; tidak ada endpoint
auth Laravel yang dibuat pada tahap ini. Route/controller bisnis lainnya juga
belum dipindahkan. Next/Better Auth tetap menjadi implementasi aktif.

Tidak ada database yang diakses atau diubah. Migrasi, seed, backup, serta
verifikasi session/password terhadap akun produksi **BELUM DIUJI**.

## Status Tahap 5 (port auth dan API secara offline)

Pekerjaan dilanjutkan setelah verifier native tersedia. `laravel/scripts/better-auth-scrypt.cjs`
menggunakan `node:crypto` untuk mempertahankan format hash Better Auth tanpa
menambahkan dependency Composer. Implementasi PHP memanggil helper melalui
Symfony Process dengan password dikirim lewat stdin, bukan argumen proses.
Vektor kompatibilitas lintas-runtime telah menghasilkan hash yang sama persis.
Node harus tersedia di runtime Laravel; lokasinya dapat diatur melalui
`BETTER_AUTH_SCRYPT_NODE_BINARY`.

Port autentikasi mencakup pendaftaran, login, logout, pembacaan sesi, permintaan
reset password, dan reset password. Cookie Better Auth tetap memakai format
bertanda tangan yang lama dan dikecualikan dari enkripsi cookie Laravel.
Resolusi sesi dan izin tetap berdasarkan record database, bukan klaim dari
cookie. Middleware sesi, kewajiban login, dan permission juga telah ditambahkan.

Controller dan route Laravel telah ditambahkan untuk katalog/pencarian,
keranjang, checkout, pengiriman, voucher, wishlist, pesanan, webhook Midtrans,
operasi/cron, engagement (ulasan/retur/newsletter/restock), serta bagian admin
yang dipetakan. `php artisan route:list --path=api` mendaftarkan 41 route.
Implementasi Next.js tetap utuh; belum dialihkan untuk menggunakan Laravel.

Verifikasi offline yang telah dijalankan:

- `php artisan test --filter=BetterAuthCompatibilityTest` — lulus, 2 tes /
  16 assertions, termasuk sign-up, verifikasi password legacy, cookie sesi,
  get-session, logout, dan kredensial salah pada skema SQLite sementara.
- Sebelumnya, sebelum tes fitur kompatibilitas ditambahkan,
  `php artisan test` lulus dengan 17 tes / 195 assertions.
- Verifikasi final `php artisan test` — lulus, 19 tes / 211 assertions.
- `vendor/bin/pint --test` pada direktori/file Laravel yang relevan — lulus.
- `php -l` pada 121 file PHP aplikasi, konfigurasi, migration, route, dan tes
  — lulus.
- `composer validate --strict` — lulus; `php artisan route:list --path=api`
  — 41 route terdaftar.

Uji integrasi route yang membutuhkan data bisnis pada MariaDB/MySQL, transaksi
checkout dan stok, admin dengan data aktual, serta email/payment eksternal
**BELUM DIUJI**. Database lama masih tidak dapat dijangkau dan backup belum
diverifikasi; tidak ada migrasi, seed, backup, atau penulisan data yang
dilakukan. Port frontend React/Next, rendering, screenshot comparison, dan
penggantian runtime aplikasi juga belum dilakukan. Laravel belum menjadi
pengganti end-to-end untuk Next.js.

## Status Tahap 6 (integrasi frontend React/Inertia)

Laravel 12 kini menggunakan React 19, Inertia 2, dan Vite untuk menyajikan
frontend lama. Ini adalah integrasi aditif: source Next.js dan seluruh route
handler tetap ada di root; markup, class, token desain, komponen, serta alur
visual tidak sengaja didesain ulang.

Pemetaan frontend:

- `laravel/resources/views/app.blade.php` dan `resources/js/app.tsx` menjadi
  shell Inertia.
- Adapter `laravel/resources/js/compat/` memetakan pemakaian
  `next/link`, `next/image`, `next/navigation`, dan `next/dynamic` oleh
  komponen yang dipakai bersama.
- `laravel/resources/js/pages/LegacyPage.tsx` memuat halaman UI lama secara
  lazy. Modul admin statis dimuat melalui glob terpisah agar rute dinamis
  `/admin/{section}` yang memakai API Next `notFound()` tidak ikut masuk ke
  bundle halaman statis.
- `src/components/homepage-view.tsx`,
  `src/components/catalog/catalog-page-view.tsx`, dan
  `src/components/catalog/product-page-view.tsx` adalah view bersama bagi
  wrapper Next dan entry Inertia.
- `laravel/app/Http/Controllers/WebPageController.php` dan
  `laravel/routes/web.php` memetakan 27 URL UI lama ke view bersama atau
  komponen Inertia. Query katalog tetap divalidasi dan diproses
  `CatalogService`.
- `laravel/resources/css/app.css` memakai design-system CSS yang ada serta font
  lokal. Aset gambar/model yang diperlukan disalin ke `laravel/public/`; source
  aset lama tidak dihapus.
- Auth client pada build Laravel kini menggunakan origin halaman aktif agar
  request same-origin tetap menggunakan host dan port Laravel saat development
  maupun deployment di balik domain yang berbeda.

Perbaikan yang ditemukan saat QA: empat halaman admin pernah menghasilkan
error client karena glob Vite mengecualikan seluruh subtree admin. Loader
dipisahkan untuk halaman admin statis dan halaman dinamis; build produksi dan
uji browser setelah koreksi berhasil.

Verifikasi frontend:

- `cd laravel; npm run build` — lulus. Ada peringatan upstream Zod tentang
  posisi anotasi tree-shaking dan chunk viewer 3D sekitar 1.045 KB (283 KB
  gzip); tidak menggagalkan build.
- `cd; pnpm exec tsc --noEmit` dan `pnpm run build` pada aplikasi Next — lulus.
  Build Next mencatat katalog pratinjau dipakai saat koneksi database gagal;
  itu bukan data Laravel dan bukan bukti integrasi database berhasil.
- Browser pada Laravel `127.0.0.1:8100`: 25 URL legacy/static dan admin
  memperoleh HTTP 200 dan komponen ter-render. Halaman home, katalog, dan detail
  produk secara sengaja tidak masuk hitungan ini karena membaca database.
- Browser: accordion FAQ dapat dibuka, panel pencarian muncul, endpoint
  `/api/auth/get-session` merespons 200 pada origin yang sama, dan ukuran mobile
  390 x 844 menghasilkan lebar dokumen 390 px tanpa horizontal overflow;
  navigasi bawah terlihat.
- Halaman admin yang membutuhkan sesi menampilkan state autentikasi diperlukan
  saat diuji tanpa akun admin. Operasi admin dengan data nyata **BELUM DIUJI**.
- Perbandingan screenshot lama-baru pada ukuran desktop/mobile dan uji visual
  semua state belum dilakukan.

## Status verifikasi end-to-end dan blocker

Verifikasi terbaru:

- `cd laravel; php artisan test` — lulus, 22 tes / 238 assertions.
- `cd laravel; vendor/bin/pint --test` — lulus.
- `cd laravel; composer validate --strict` — lulus.
- `cd laravel; npm run build` — lulus dengan peringatan bundle yang dicatat di
  atas.
- `cd; pnpm exec tsc --noEmit` lalu `pnpm run build` — lulus untuk aplikasi
  Next lama.
- Pengguna mengonfirmasi MySQL aktif, `laravel/.env` memakai database `m1_dev`,
  schema legacy telah diimpor, dan data produksi tidak tersedia. Koneksi TCP
  MySQL terjangkau; cache konfigurasi Laravel dibersihkan.
- Browser GET `/` — HTTP 200 dan homepage ter-render. GET `/katalog` — HTTP 200
  dengan empty state (0 produk). GET `/produk/does-not-exist` — HTTP 404 karena
  tidak ada produk dengan slug tersebut. GET `/api/health` — HTTP 200 JSON.
- Perbaikan error SQLite tidak memerlukan pembuatan file SQLite atau migration.
  Pada verifikasi ini tidak ada migration, seeder, ataupun penulisan database
  yang dijalankan oleh assistant.
- Autentikasi terhadap akun nyata, cart/wishlist persisten, checkout, stok,
  pembayaran, order, detail produk, dan admin dengan data yang sesungguhnya
  **BELUM DIUJI**. Database dapat dijangkau tetapi belum memiliki data produksi;
  jangan mengisi katalog dengan data dummy sebagai pengganti data bisnis.

## Menjalankan secara lokal

1. Di `laravel/`, pasang dependensi dengan `composer install` dan `npm install`.
2. Siapkan `.env` lokal dari `.env.example`; isi `APP_KEY`, `APP_URL`,
   konfigurasi MySQL/MariaDB yang benar, serta Node binary untuk kompatibilitas
   hash (`BETTER_AUTH_SCRYPT_NODE_BINARY`). Atur credential layanan eksternal
   hanya bila integrasi tersebut memang dipakai. Jangan menaruh secret di Git
   atau chat.
3. Pastikan server database yang benar dapat dijangkau dan backup terverifikasi
   sebelum menjalankan migrasi atau menulis data. Migration baseline hanya
   ditujukan untuk database kosong dan menolak tabel M1 yang sudah ada; jangan
   menjalankannya pada database lama tanpa audit skema dan prosedur migrasi
   data yang disetujui.
4. Build aset dengan `npm run build`, lalu jalankan `php artisan serve`.
   Untuk pengembangan aset gunakan `npm run dev` di terminal kedua. Jangan
   gunakan database SQLite kosong sebagai pengganti data lama.

## Kesimpulan migrasi

Lapisan model/service/API Laravel dan integrasi frontend/Inertia sudah
ditambahkan secara aditif, dan source Next lama tetap tersedia. Akan tetapi
Laravel **belum dapat menggantikan Next.js secara end-to-end atau dinyatakan
siap produksi** sampai koneksi database asli, skema aktual, dan backup dapat
diverifikasi; halaman katalog memerlukan database yang dapat dijangkau.
Sesudah prasyarat itu dipenuhi, perlu uji browser serta transaksi nyata
terkontrol untuk autentikasi/data lama, cart, checkout, stok, payment/webhook,
order, dan admin. Nilai email/jam layanan yang masih berupa placeholder serta
perbedaan aturan checkout/ongkir/payment yang tercatat di atas juga perlu
konfirmasi bisnis sebelum publikasi.

## Finalisasi audit konten dan validasi

Pembaruan 30 Desember 2026:

- Menyamakan validasi CRUD produk Laravel: field inti wajib pada pembuatan,
  PATCH menerima field parsial, PATCH kosong ditolak, dan status publikasi
  lama dipertahankan saat field itu tidak dikirim.
- Menghapus pembuatan akun `Test User` dari seeder. Menjalankan seeder tidak
  lagi membuat akun atau data contoh.
- Menghapus default sender email `example.com`. Resend hanya dianggap siap
  jika `RESEND_API_KEY` dan `EMAIL_FROM` tersedia; email ditandai skipped dan
  dicatat eksplisit jika konfigurasi belum lengkap. Checkout tidak lagi
  memakai `customer@example.com` ketika email akun tidak ditemukan.
- Halaman privasi, syarat, pengiriman, dan retur yang belum disahkan
  menampilkan pesan ketersediaan aman pada build production; bagian draft dan
  placeholder hanya tersedia di development. FAQ tidak lagi memuat alamat atau
  jam layanan rekaan dan memberi tahu bahwa kanal kontak belum tersedia.
- Mengganti klaim pemasaran beranda/footer/metadata yang tidak terverifikasi
  dengan deskripsi fungsi katalog dan transaksi. Label internal “Tahap 2” dan
  badge ukuran statis pada halaman design system dihapus. Detail produk kini
  menyatakan informasi material/perawatan belum tersedia jika kolom katalog
  tersebut kosong, bukan menambahkan spesifikasi contoh.
- Katalog pratinjau Next tetap dapat digunakan untuk development, tetapi
  database yang tidak dikonfigurasi/gagal pada production sekarang menghasilkan
  error eksplisit, bukan menampilkan produk contoh. Homepage Next menunggu
  request runtime agar katalog tidak tertanam ke output statis saat build.
- Browser pada Laravel `127.0.0.1:8100`: halaman privasi, syarat, pengiriman,
  dan retur masing-masing HTTP 200; seluruhnya menampilkan pesan “Informasi
  belum tersedia” tanpa placeholder legal. Beranda dan FAQ memuat; accordion
  FAQ terbuka; tombol pencarian membuka dialog. Pada viewport 390 × 844,
  lebar dokumen 375 px dan tidak ada horizontal overflow. Beranda tidak
  menampilkan produk contoh saat database kosong.
- Error `database.sqlite` yang dilaporkan sebelumnya telah diatasi dengan
  konfigurasi MySQL aktif dan pembersihan cache konfigurasi. Tidak dibuat file
  SQLite, tidak dijalankan migration/seeder, dan tidak ada penulisan database.

Verifikasi setelah pembaruan:

- `pnpm exec vitest run` — lulus, 20 file / 59 tes.
- `pnpm exec tsc --noEmit` — lulus.
- `pnpm run build` — lulus untuk Next.js 16; halaman beranda terdeteksi sebagai
  server-rendered, dan tidak memakai katalog demo pada production.
- `cd laravel; php artisan test` — lulus, 26 tes / 246 assertions.
- `cd laravel; vendor/bin/pint --test` — lulus.
- `cd laravel; composer validate --strict` — lulus.
- `cd laravel; npm run build` — lulus; peringatan bundle viewer 3D sekitar
  1.045 KB serta anotasi upstream Zod tetap ada.
- Operasi admin terhadap database MySQL berisi produk, autentikasi pengguna
  nyata, checkout/stock/payment, pengiriman/email eksternal, serta perbandingan
  screenshot desktop/mobile dengan data produksi — **BELUM DIUJI** karena
  belum tersedia data bisnis/akun yang dapat dipakai. Koneksi jaringan MySQL
  bukan bukti bahwa alur transaksi end-to-end berhasil.
- URL `127.0.0.1:3100` bukan port default yang dikonfigurasi: `pnpm dev` pada
  aplikasi Next lama memakai port 3000; `php artisan serve` memakai 8000
  kecuali diberi opsi port. Browser QA Laravel pada sesi ini memakai listener
  aktif `127.0.0.1:8100`.

Input pemilik usaha yang masih diperlukan: identitas badan usaha dan kontak
resmi; kebijakan privasi dan retensi data; syarat retur/refund dan pengiriman;
sender email terverifikasi; serta katalog, harga, material, ukuran dan stok
resmi. Pemilik usaha juga perlu menetapkan sumber aturan yang berlaku untuk
checkout login/guest, lama reservasi dan retry pembayaran, serta Biteship vs
tarif flat / Midtrans vs Mock Payment-COD sebelum menyatakan implementasi
sesuai kebutuhan bisnis.

## Finalisasi halaman Kebijakan Privasi

Pembaruan 30 Desember 2026:

- Mengganti seluruh draft pada halaman privasi dengan nama M1 Footwear, lokasi
  Wonosobo, Jawa Tengah, Indonesia, dan email resmi `m1footwear@gmail.com`.
- Menjelaskan kategori data sesuai fitur akun, keranjang/wishlist, pesanan,
  layanan pelanggan, dan newsletter; tujuan, cookie/penyimpanan teknis,
  pengamanan wajar, penyimpanan selama diperlukan, hak pelanggan, dan cara
  menghubungi pengelola.
- Pembayaran ditulis kondisional terhadap opsi yang benar-benar muncul saat
  checkout. Mock Payment dijelaskan hanya sebagai simulasi bila ditawarkan
  untuk pengujian; Midtrans dan transfer bank tidak dinyatakan sebagai metode
  aktif. Ekspedisi disebut hanya sebagai opsi yang mungkin tersedia untuk
  alamat tujuan, tanpa menyatakan kerja sama tertentu.
- Metadata privasi tidak memuat placeholder. Footer menampilkan alamat
  operasional dan email sebagai tautan mailto; formulir newsletter dan
  navigasi yang ada tetap dipertahankan.
- Tanggal pembaruan tercantum 30 Desember 2026, sesuai tanggal pengerjaan.
- Browser preview Laravel menampilkan seluruh bagian kebijakan, alamat dan
  tautan email pada halaman/footer tanpa catatan pengembangan atau placeholder.
-  Pada viewport 390 × 844 tidak ditemukan horizontal overflow; halaman
  mengembalikan HTTP 200. Build Next dan Vite/Laravel serta TypeScript lulus
  setelah redaksi final. Unit test frontend: 20 file / 59 tes lulus.
- Kebijakan tetap perlu ditinjau dan disahkan pemilik usaha sebelum dianggap
  sebagai dokumen hukum final.

## Penyempurnaan scrolling dan motion

Pembaruan 30 Desember 2026:

- Audit penuh tidak menemukan custom vertical scroll indicator, progress sidebar,
  section-dot navigation, atau scroll position tracker di sisi viewport.
  Scrollbar browser tidak disembunyikan secara global. Scrollbar horizontal
  khusus kategori kini tidak lagi memakai utility penyembunyian custom.
- Sticky header dipertahankan dengan transisi background dan bayangan.
  Hide-on-scroll-down berlaku pada desktop; pada breakpoint mobile header tetap
  stabil agar navigasi bawah dan konten tidak terganggu.
- Reveal 400–680 ms memakai IntersectionObserver dan easing editorial.
  Product card menerima stagger, banner mendapatkan image-mask reveal,
  dan gambar detail produk dirender dalam wrapper sticky untuk desktop.
- Scroll linked rotation pada viewer 3D tetap terbatas pada perangkat yang
  mendukung WebGL dan dinonaktifkan untuk prefers-reduced-motion.
- Browser pada viewport mobile 390 × 844: no horizontal overflow, halaman
  tetap dapat digulir, header tetap terlihat saat scroll, dan tidak ditemukan
  elemen fixed dekoratif di sisi kiri atau kanan. Pada desktop 1440 × 900,
  header menyembunyikan diri saat scroll down dan kembali saat scroll up.
