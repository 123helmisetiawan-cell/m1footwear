import type { Metadata } from "next";
import { InformationPage, type InformationSection } from "@/components/information-page";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan",
  description:
    "Ketentuan penggunaan situs, pemesanan, pembayaran, pengiriman, dan layanan M1 Footwear.",
  alternates: { canonical: "/syarat-ketentuan" },
};

const sections: readonly InformationSection[] = [
  {
    title: "Pengelola",
    content: (
      <p>Situs ini proyek tugas M1 Footwear di Wonosobo, Jawa Tengah, Indonesia. Kontak: m1footwear@gmail.com.</p>
    ),
  },
  {
    title: "Produk",
    content: (
      <p>Foto, harga, ukuran, warna, dan stok untuk demonstrasi.</p>
    ),
  },
  {
    title: "Pembayaran",
    content: (
      <p>Hanya simulasi dalam Rupiah. Pengguna jangan mengirim uang atau memasukkan data rekening/kartu asli.</p>
    ),
  },
  {
    title: "Pesanan",
    content: (
      <p>Hanya untuk menguji alur dan tidak diproses nyata.</p>
    ),
  },
  {
    title: "Pengiriman dan retur",
    content: (
      <p>Hanya simulasi. Pertahankan tautan ke halaman kebijakannya.</p>
    ),
  },
  {
    title: "Kendala",
    content: (
      <p>Hubungi email di atas, tanpa jaminan waktu respons.</p>
    ),
  },
  {
    title: "Tanggal berlaku dan hukum",
    content: (
      <p>Berlaku mulai 30 Desember 2026, mengacu pada hukum Indonesia. Keberatan diselesaikan lebih dahulu secara musyawarah.</p>
    ),
  },
];

export default function SyaratKetentuanPage() {
  return (
    <InformationPage
      breadcrumbLabel="Syarat & Ketentuan"
      eyebrow="Legal"
      title="Syarat & Ketentuan"
      description="Ketentuan penggunaan situs dan informasi yang perlu diperiksa sebelum menyelesaikan pesanan."
      draftNotice="Mode Demo: Website ini dibuat untuk keperluan tugas. Tidak ada penjualan, pembayaran, atau pengiriman barang sungguhan."
      sections={sections}
    />
  );
}
