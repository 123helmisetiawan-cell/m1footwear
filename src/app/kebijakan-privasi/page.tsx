import type { Metadata } from "next";
import { InformationPage, type InformationSection } from "@/components/information-page";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Informasi mengenai data pribadi yang digunakan dalam layanan M1 Footwear dan cara pelanggan dapat menghubungi pengelola.",
  alternates: { canonical: "/kebijakan-privasi" },
};

const sections: readonly InformationSection[] = [
  {
    title: "Pengelola data",
    content: (
      <p>
        Layanan M1 Footwear dikelola oleh <strong>[Nama badan usaha/pelaku usaha]</strong>,
        beralamat di <strong>[Alamat operasional]</strong>. Hubungi{" "}
        <strong>[Email resmi privasi]</strong> untuk pertanyaan terkait data pribadi.
      </p>
    ),
  },
  {
    title: "Data yang diproses",
    content: (
      <>
        <p>
          Bergantung pada fitur yang Anda gunakan, data dapat mencakup nama, alamat email,
          nomor telepon, alamat pengiriman, rincian dan status pesanan, pilihan produk, serta
          informasi akun yang diperlukan untuk mengakses layanan. Jika Anda meminta pengingat
          ketersediaan ukuran, email yang diberikan untuk permintaan tersebut juga diproses.
        </p>
        <p>
          Alamat email yang mendaftar newsletter diproses setelah persetujuan pada formulir.
          Informasi teknis yang diperlukan untuk menjaga sesi, keranjang, keamanan, dan fungsi
          situs juga dapat diproses oleh layanan.
        </p>
      </>
    ),
  },
  {
    title: "Tujuan penggunaan",
    content: (
      <p>
        Informasi digunakan untuk menjalankan akun dan keranjang, memproses pesanan,
        menampilkan status pesanan, menyediakan dukungan pelanggan, mengirim pembaruan yang
        diminta, serta menjaga keamanan dan keandalan situs. Penggunaan untuk tujuan lain
        memerlukan dasar pemrosesan yang sesuai dan pemberitahuan yang diperlukan.
      </p>
    ),
  },
  {
    title: "Pembayaran, pengiriman, dan penyedia layanan",
    content: (
      <p>
        Jika transaksi menggunakan penyedia pembayaran, pengiriman, hosting, atau layanan
        teknis eksternal, data yang diperlukan dapat diproses oleh penyedia terkait. Sebelum
        halaman ini diterbitkan, cantumkan nama penyedia aktif, peran, kategori data, lokasi
        pemrosesan, dan tautan kebijakan privasinya: <strong>[Daftar penyedia dan tautan]</strong>.
        Jangan mencantumkan penyedia yang belum digunakan.
      </p>
    ),
  },
  {
    title: "Cookie dan penyimpanan di perangkat",
    content: (
      <p>
        Fitur autentikasi dan keranjang dapat menggunakan penyimpanan teknis yang diperlukan
        agar situs bekerja. Situs juga dapat menyimpan daftar produk yang baru dilihat pada
        perangkat. Konfigurasi analitik, iklan, atau cookie non-esensial harus dijelaskan dan
        meminta persetujuan bila diwajibkan sebelum diaktifkan.
      </p>
    ),
  },
  {
    title: "Keamanan dan masa penyimpanan",
    content: (
      <p>
        Akses data dibatasi sesuai kebutuhan operasional dan langkah pengamanan yang
        diterapkan pada sistem. Tidak ada metode transmisi atau penyimpanan yang dapat
        dijanjikan bebas risiko. Tetapkan dan cantumkan masa penyimpanan untuk akun,
        transaksi, newsletter, dan permintaan dukungan: <strong>[Jadwal retensi data]</strong>.
      </p>
    ),
  },
  {
    title: "Permintaan dan hak Anda",
    content: (
      <p>
        Untuk meminta informasi, akses, koreksi, penarikan persetujuan, atau penanganan data
        lain yang tersedia menurut ketentuan yang berlaku, hubungi{" "}
        <strong>[Email resmi privasi]</strong> dan jelaskan permintaan Anda. Verifikasi identitas
        mungkin diperlukan sebelum permintaan diproses.
      </p>
    ),
  },
  {
    title: "Perubahan kebijakan",
    content: (
      <p>
        Kebijakan ini terakhir berlaku sejak <strong>[Tanggal berlaku]</strong>. Jika praktik
        pengelolaan data berubah, perbarui halaman ini beserta tanggalnya sebelum perubahan
        diberlakukan.
      </p>
    ),
  },
];

export default function KebijakanPrivasiPage() {
  return (
    <InformationPage
      breadcrumbLabel="Kebijakan Privasi"
      eyebrow="Legal"
      title="Kebijakan Privasi"
      description="Penjelasan tentang data yang digunakan oleh layanan M1 Footwear, tujuan pemrosesan, dan cara menghubungi pengelola."
      draftNotice="Ganti seluruh teks dalam tanda kurung siku dengan identitas, kontak, penyedia, dan masa retensi yang benar. Tinjau bersama penanggung jawab privasi sebelum halaman ini menjadi kebijakan resmi."
      sections={sections}
    />
  );
}
