import type { Metadata } from "next";
import Link from "next/link";
import { InformationPage, type InformationSection } from "@/components/information-page";

export const metadata: Metadata = {
  title: "Kebijakan Pengiriman",
  description:
    "Informasi pilihan layanan, biaya, estimasi, dan pelacakan pengiriman pesanan M1 Footwear.",
  alternates: { canonical: "/kebijakan-pengiriman" },
};

const sections: readonly InformationSection[] = [
  {
    title: "Pilihan layanan dan ongkos kirim",
    content: (
      <p>
        Pilihan layanan dan tarif yang tersedia ditampilkan pada checkout berdasarkan
        alamat tujuan dan rincian kiriman. Nilai pada checkout menjadi acuan pesanan.
        Cantumkan nama penyedia aktif dan batas cakupan layanan setelah konfigurasi
        operasional dikonfirmasi: <strong>[Penyedia dan area layanan]</strong>.
      </p>
    ),
  },
  {
    title: "Waktu pemrosesan dan estimasi tiba",
    content: (
      <p>
        Waktu penyiapan pesanan setelah pembayaran dikonfirmasi:{" "}
        <strong>[Waktu pemrosesan pesanan]</strong>. Estimasi pada layanan pengiriman
        merupakan informasi dari layanan yang dipilih, bukan tanggal penerimaan yang
        dijamin. Perbarui informasi ini jika jadwal operasional atau layanan berubah.
      </p>
    ),
  },
  {
    title: "Alamat dan penerimaan pesanan",
    content: (
      <p>
        Pastikan nama penerima, nomor telepon, alamat lengkap, kecamatan, kota, dan kode pos
        benar sebelum konfirmasi. Perubahan alamat setelah pesanan diproses bergantung pada
        status kiriman dan kebijakan penyedia pengiriman.
      </p>
    ),
  },
  {
    title: "Pelacakan dan kendala pengiriman",
    content: (
      <p>
        Status pesanan dapat diperiksa melalui halaman{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/lacak-pesanan">
          Lacak Pesanan
        </Link>{" "}
        atau riwayat pada akun. Informasi resi tersedia setelah tercatat pada pesanan.
        Untuk alamat yang keliru, kiriman tertunda, atau paket bermasalah, hubungi{" "}
        <strong>[Email resmi layanan pelanggan]</strong> dan sertakan nomor pesanan.
      </p>
    ),
  },
  {
    title: "Paket rusak atau isi tidak sesuai",
    content: (
      <p>
        Jika paket diterima dalam keadaan rusak atau isi tidak sesuai, simpan kemasan dan
        dokumentasikan kondisi paket serta barang. Hubungi{" "}
        <strong>[Email resmi layanan pelanggan]</strong> dalam{" "}
        <strong>[Batas waktu pelaporan]</strong>. Rincian bukti, pemeriksaan, serta tindak
        lanjut harus dikonfirmasi oleh pengelola sebelum kebijakan ini diterbitkan.
      </p>
    ),
  },
  {
    title: "Pertanyaan tentang retur",
    content: (
      <p>
        Pengajuan retur dan penukaran mengikuti{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/kebijakan-retur">
          Kebijakan Retur & Penukaran
        </Link>
        . Tarif pengiriman awal atau biaya pengiriman retur dapat berbeda sesuai keputusan
        operasional yang dicantumkan pada kebijakan tersebut.
      </p>
    ),
  },
];

export default function KebijakanPengirimanPage() {
  return (
    <InformationPage
      breadcrumbLabel="Kebijakan Pengiriman"
      eyebrow="Layanan"
      title="Kebijakan Pengiriman"
      description="Informasi tarif, estimasi, dan pelacakan pesanan M1 Footwear."
      draftNotice="Sebelum publikasi, isi penyedia dan area layanan, waktu pemrosesan, kontak resmi, serta batas waktu pelaporan paket bermasalah. Gunakan hanya detail operasional yang telah dikonfirmasi."
      sections={sections}
    />
  );
}
