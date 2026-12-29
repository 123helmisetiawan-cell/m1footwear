import type { Metadata } from "next";
import Link from "next/link";
import { InformationPage, type InformationSection } from "@/components/information-page";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan",
  description:
    "Ketentuan penggunaan situs, pemesanan, pembayaran, pengiriman, dan layanan M1 Footwear.",
  alternates: { canonical: "/syarat-ketentuan" },
};

const sections: readonly InformationSection[] = [
  {
    title: "Ruang lingkup dan identitas penjual",
    content: (
      <p>
        Ketentuan ini mengatur penggunaan situs dan proses pemesanan produk M1 Footwear.
        Penjual yang bertanggung jawab adalah <strong>[Nama badan usaha/pelaku usaha]</strong>,
        dengan alamat dan kontak resmi <strong>[Alamat dan kontak]</strong>. Lengkapi identitas
        tersebut sebelum menerima pesanan publik.
      </p>
    ),
  },
  {
    title: "Informasi produk dan ketersediaan",
    content: (
      <p>
        Foto, deskripsi, pilihan warna, ukuran, dan stok ditampilkan berdasarkan informasi
        produk yang tersedia pada katalog. Ketersediaan dan detail akhir perlu diperiksa
        kembali pada saat pesanan diproses. Jika informasi produk atau stok perlu dikoreksi,
        hubungi pelanggan melalui saluran resmi sebelum menyelesaikan pesanan.
      </p>
    ),
  },
  {
    title: "Harga dan pembayaran",
    content: (
      <p>
        Harga produk ditampilkan dalam Rupiah (IDR). Rincian produk, ongkos kirim, metode
        pembayaran yang tersedia, jumlah akhir, dan batas waktu pembayaran ditampilkan pada
        halaman checkout atau instruksi pesanan. Pembayaran dianggap diterima setelah status
        transaksi terkonfirmasi pada sistem.
      </p>
    ),
  },
  {
    title: "Pemesanan dan perubahan pesanan",
    content: (
      <p>
        Periksa pilihan produk, ukuran, alamat, dan rincian pembayaran sebelum mengirim
        pesanan. Untuk koreksi atau pembatalan, gunakan informasi kontak yang dicantumkan pada
        konfirmasi pesanan; kemungkinan perubahan bergantung pada status pemrosesan saat
        permintaan diterima. Jangan menganggap pesanan telah dibatalkan sebelum ada konfirmasi.
      </p>
    ),
  },
  {
    title: "Pengiriman dan pengajuan retur",
    content: (
      <p>
        Tarif serta pilihan layanan yang tersedia dapat dilihat sebelum pesanan dikonfirmasi.
        Proses dan syarat pengiriman dijelaskan dalam{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/kebijakan-pengiriman">
          Kebijakan Pengiriman
        </Link>
        . Cara mengajukan retur atau penukaran, batas waktu, dan biaya harus mengikuti{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/kebijakan-retur">
          Kebijakan Retur & Penukaran
        </Link>
        .
      </p>
    ),
  },
  {
    title: "Pertanyaan dan penyelesaian kendala",
    content: (
      <p>
        Jika terjadi kendala transaksi, hubungi layanan pelanggan melalui{" "}
        <strong>[Email resmi layanan pelanggan]</strong> dan sertakan nomor pesanan bila ada.
        Cantumkan waktu respons layanan yang telah disetujui pemilik usaha:{" "}
        <strong>[Jam layanan dan target respons]</strong>.
      </p>
    ),
  },
  {
    title: "Tanggal berlaku dan hukum yang digunakan",
    content: (
      <p>
        Ketentuan ini berlaku mulai <strong>[Tanggal berlaku]</strong>. Lengkapi klausul hukum
        yang berlaku serta cara penanganan sengketa setelah ditinjau oleh penasihat yang
        berwenang: <strong>[Hukum dan mekanisme penyelesaian sengketa]</strong>.
      </p>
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
      draftNotice="Lengkapi identitas penjual, kontak, jadwal layanan, tanggal berlaku, dan klausul sengketa. Minta tinjauan hukum sebelum halaman ini dipublikasikan sebagai ketentuan yang mengikat."
      sections={sections}
    />
  );
}
