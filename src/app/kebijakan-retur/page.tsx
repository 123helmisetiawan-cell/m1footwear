import type { Metadata } from "next";
import { InformationPage, type InformationSection } from "@/components/information-page";

export const metadata: Metadata = {
  title: "Kebijakan Retur & Penukaran",
  description:
    "Informasi pengajuan retur, penukaran ukuran, pemeriksaan barang, dan pengembalian dana M1 Footwear.",
  alternates: { canonical: "/kebijakan-retur" },
};

const sections: readonly InformationSection[] = [
  {
    title: "Cakupan dan kelayakan pengajuan",
    content: (
      <p>
        Formulir pada situs saat ini dapat diajukan untuk pesanan berstatus Dikirim atau
        Selesai. Pengiriman formulir hanya mencatat permintaan; tidak berarti retur,
        penukaran, atau refund telah disetujui. Pemilik usaha perlu menetapkan alasan yang
        dapat diterima, kondisi barang, dan pengecualian: <strong>[Syarat kelayakan retur]</strong>.
      </p>
    ),
  },
  {
    title: "Batas waktu dan kondisi barang",
    content: (
      <p>
        Ajukan permintaan dalam <strong>[Batas waktu sejak pesanan diterima]</strong>. Tetapkan
        ketentuan tentang pemakaian, label, kotak, aksesori, bukti pembelian, dan kerusakan
        sebelum menerbitkan kebijakan ini: <strong>[Kondisi barang dan pengecualian]</strong>.
        Jangan kirim barang sebelum menerima instruksi dari layanan pelanggan.
      </p>
    ),
  },
  {
    title: "Cara mengajukan",
    content: (
      <ol className="list-decimal space-y-2 pl-5">
        <li>Buka detail pesanan melalui akun atau halaman pelacakan pesanan.</li>
        <li>Pilih pengajuan retur, penukaran, atau refund jika opsi tersedia untuk status pesanan.</li>
        <li>Isi jenis permintaan, alasan, dan keterangan yang diminta pada formulir.</li>
        <li>
          Tunggu pemeriksaan dan instruksi dari layanan pelanggan sebelum mengirim barang.
          Kontak resmi: <strong>[Email resmi layanan pelanggan]</strong>.
        </li>
      </ol>
    ),
  },
  {
    title: "Biaya pengiriman retur dan penukaran",
    content: (
      <p>
        Penanggung biaya pengiriman retur maupun pengiriman pengganti:{" "}
        <strong>[Aturan biaya kirim retur/penukaran]</strong>. Cantumkan juga cara pengiriman
        dan alamat tujuan yang sah: <strong>[Prosedur dan alamat retur]</strong>.
      </p>
    ),
  },
  {
    title: "Pemeriksaan dan hasil permintaan",
    content: (
      <p>
        Setiap permintaan perlu diperiksa terhadap syarat yang telah ditetapkan. Hasil
        pemeriksaan dan langkah berikutnya disampaikan melalui{" "}
        <strong>[Saluran pemberitahuan]</strong> dalam{" "}
        <strong>[Target waktu pemeriksaan]</strong>. Pilihan pengganti bergantung pada
        ketersediaan stok saat pemeriksaan selesai.
      </p>
    ),
  },
  {
    title: "Pengembalian dana",
    content: (
      <p>
        Metode refund, pihak yang memproses, dan estimasi penyelesaian:{" "}
        <strong>[Metode dan jangka waktu refund]</strong>. Waktu dana terlihat pada rekening
        atau metode pembayaran dapat mengikuti proses penyedia terkait. Jangan menjanjikan
        waktu pengembalian sebelum alur pembayaran dan refund dikonfirmasi.
      </p>
    ),
  },
];

export default function KebijakanReturPage() {
  return (
    <InformationPage
      breadcrumbLabel="Retur & Penukaran"
      eyebrow="Layanan"
      title="Kebijakan Retur & Penukaran"
      description="Langkah pengajuan pada situs, beserta rincian operasional yang harus dikonfirmasi sebelum transaksi publik."
      draftNotice="Batas waktu, kondisi kelayakan, biaya kirim, kontak, alur pemeriksaan, dan waktu refund belum tersedia sebagai ketentuan bisnis terverifikasi. Lengkapi bagian bertanda kurung siku sebelum publikasi."
      sections={sections}
    />
  );
}
