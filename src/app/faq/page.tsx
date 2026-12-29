import type { Metadata } from "next";
import Link from "next/link";
import { Accordion } from "@/components/ui/accordion";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = {
  title: "Kontak & FAQ",
  description:
    "Jawaban tentang pemesanan, pembayaran, pengiriman, ukuran, dan pengajuan retur M1 Footwear.",
  alternates: { canonical: "/faq" },
};

const ORDER_FAQ = [
  {
    id: "guest",
    title: "Bisakah saya berbelanja tanpa membuat akun?",
    content:
      "Ya. Checkout tamu tersedia. Gunakan email aktif agar informasi dan akses pelacakan pesanan dapat dikirimkan ke alamat yang benar.",
  },
  {
    id: "payment",
    title: "Metode dan batas waktu pembayaran apa yang berlaku?",
    content:
      "Metode yang tersedia, jumlah akhir, dan batas waktu ditampilkan pada checkout atau instruksi pesanan. Pesanan diproses setelah status pembayaran terkonfirmasi.",
  },
  {
    id: "late-payment",
    title: "Apa yang perlu dilakukan jika pembayaran terlambat atau status belum berubah?",
    content:
      "Periksa status pesanan dan bukti transaksi terlebih dahulu. Jika status belum diperbarui, hubungi layanan pelanggan dengan nomor pesanan dan bukti pembayaran. Jangan mengirim data kartu atau kata sandi.",
  },
  {
    id: "cancel",
    title: "Bisakah pesanan dibatalkan atau alamat diubah?",
    content:
      "Kemungkinan perubahan bergantung pada status pemrosesan pesanan. Hubungi layanan pelanggan sesegera mungkin; tunggu konfirmasi sebelum menganggap perubahan atau pembatalan telah dilakukan.",
  },
  {
    id: "track",
    title: "Di mana saya dapat melihat status pesanan?",
    content: (
      <>
        Pelanggan yang masuk dapat memeriksa riwayat pada halaman akun. Pesanan tamu dapat
        diperiksa melalui{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/lacak-pesanan">
          halaman Lacak Pesanan
        </Link>
        . Nomor resi muncul setelah tersedia pada pesanan.
      </>
    ),
  },
];

const SHIPPING_FAQ = [
  {
    id: "shipping-cost",
    title: "Bagaimana tarif dan estimasi pengiriman dihitung?",
    content:
      "Pilihan layanan, tarif, dan estimasi yang tersedia ditampilkan berdasarkan alamat tujuan dan rincian kiriman. Estimasi berasal dari layanan pengiriman dan bukan jaminan tanggal tiba.",
  },
  {
    id: "shipping-status",
    title: "Mengapa nomor resi belum muncul?",
    content:
      "Informasi resi tampil setelah tercatat pada pesanan. Jika pengiriman sudah diproses tetapi informasi belum tersedia, hubungi layanan pelanggan dengan nomor pesanan.",
  },
];

const PRODUCT_FAQ = [
  {
    id: "size",
    title: "Bagaimana cara memilih ukuran sepatu?",
    content: (
      <>
        Ukur kedua kaki dalam posisi berdiri, lalu gunakan ukuran kaki yang lebih panjang
        sebagai panduan. Kalkulator dan tabel yang tersedia adalah estimasi; lihat{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/panduan-ukuran">
          Panduan Ukuran
        </Link>{" "}
        dan perhatikan catatan fit pada setiap produk.
      </>
    ),
  },
  {
    id: "restock",
    title: "Bisakah saya mendapat kabar saat ukuran yang habis tersedia?",
    content:
      "Jika formulir pengingat stok tersedia pada halaman produk, masukkan email dan ukuran yang diinginkan. Pengingat hanya berlaku untuk produk dan ukuran yang didukung oleh formulir tersebut.",
  },
];

const RETURNS_FAQ = [
  {
    id: "return-eligibility",
    title: "Apakah setiap permintaan retur atau refund otomatis disetujui?",
    content:
      "Tidak. Pengajuan yang tercatat tetap perlu diperiksa. Formulir situs saat ini tersedia untuk pesanan berstatus Dikirim atau Selesai; syarat kelayakan, batas waktu, biaya, dan hasil pemeriksaan harus mengikuti Kebijakan Retur & Penukaran yang telah dilengkapi pemilik usaha.",
  },
  {
    id: "return-steps",
    title: "Bagaimana cara mengajukan retur atau penukaran?",
    content: (
      <>
        Buka detail pesanan melalui akun atau pelacakan tamu, lalu gunakan formulir jika
        tersedia. Isi alasan dan keterangan, kemudian tunggu instruksi sebelum mengirim barang.
        Baca{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/kebijakan-retur">
          Kebijakan Retur & Penukaran
        </Link>
        .
      </>
    ),
  },
];

export default function FaqPage() {
  return (
    <Container size="narrow" className="py-8 sm:py-10 md:py-14">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Kontak & FAQ" }]} />
      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Bantuan"
          title="Kontak & Pertanyaan Umum"
          lead="Informasi praktis tentang penggunaan katalog, pesanan, pengiriman, ukuran, dan pengajuan layanan."
        />
      </div>

      <div className="mt-9 space-y-9 sm:mt-10 sm:space-y-11">
        <section>
          <h2 className="mb-4 font-serif text-2xl font-medium text-foreground">Pesanan & pembayaran</h2>
          <Accordion items={ORDER_FAQ} />
        </section>
        <section>
          <h2 className="mb-4 font-serif text-2xl font-medium text-foreground">Pengiriman</h2>
          <Accordion items={SHIPPING_FAQ} />
        </section>
        <section>
          <h2 className="mb-4 font-serif text-2xl font-medium text-foreground">Produk & ukuran</h2>
          <Accordion items={PRODUCT_FAQ} />
        </section>
        <section>
          <h2 className="mb-4 font-serif text-2xl font-medium text-foreground">Retur & penukaran</h2>
          <Accordion items={RETURNS_FAQ} />
        </section>
      </div>

      <section className="mt-10 border border-border bg-surface p-5 sm:mt-12 sm:p-6">
        <h2 className="font-serif text-2xl font-medium text-foreground">Kontak layanan pelanggan</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Untuk pertanyaan pesanan atau kendala layanan, hubungi{" "}
          <strong>[Email resmi layanan pelanggan]</strong>. Sertakan nomor pesanan bila ada;
          jangan sertakan kata sandi atau data pembayaran rahasia.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-subtle">
          Jam operasional dan target waktu respons: <strong>[Jam layanan dan target respons]</strong>.
        </p>
      </section>
    </Container>
  );
}
