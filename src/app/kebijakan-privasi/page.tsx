import type { Metadata } from "next";
import { InformationPage, type InformationSection } from "@/components/information-page";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Kebijakan Privasi M1 Footwear menjelaskan penggunaan data pelanggan, pilihan pembayaran dan pengiriman, serta cara menghubungi kami.",
  alternates: { canonical: "/kebijakan-privasi" },
};

const sections: readonly InformationSection[] = [
  {
    title: "Pengelola data",
    content: (
      <p>
        M1 Footwear mengelola layanan dan data pribadi yang digunakan melalui
        website ini. Kegiatan operasional kami berlokasi di Wonosobo, Jawa
        Tengah, Indonesia. Untuk pertanyaan atau permintaan terkait privasi,
        hubungi{" "}
        <a
          className="font-medium text-foreground underline underline-offset-2 hover:text-accent"
          href="mailto:m1footwear@gmail.com"
        >
          m1footwear@gmail.com
        </a>
        .
      </p>
    ),
  },
  {
    title: "Data yang kami proses",
    content: (
      <>
        <p>
          Kami memproses data yang diperlukan sesuai fitur yang Anda gunakan.
          Data tersebut dapat meliputi nama, alamat email, nomor telepon, alamat
          pengiriman, dan informasi akun; produk, varian, keranjang, serta
          wishlist yang Anda pilih; dan informasi pesanan, pembayaran, serta
          status transaksi.
        </p>
        <p>
          Jika Anda menghubungi layanan pelanggan, kami juga memproses isi
          komunikasi dan informasi yang Anda berikan untuk menanggapi
          pertanyaan tersebut. Informasi newsletter diproses apabila Anda
          mendaftar dan memberikan persetujuan melalui formulir.
        </p>
      </>
    ),
  },
  {
    title: "Cara kami menggunakan data",
    content: (
      <p>
        Data digunakan untuk membuat dan mengelola akun, menyimpan keranjang dan
        wishlist, memproses pesanan, mengirim informasi terkait pesanan,
        membantu pembayaran dan pengiriman, menanggapi pertanyaan pelanggan,
        serta menjaga keamanan dan keandalan website. Kami tidak menggunakan
        data untuk tujuan lain tanpa dasar pemrosesan yang sesuai dan
        pemberitahuan yang diperlukan.
      </p>
    ),
  },
  {
    title: "Pembayaran dan pengiriman",
    content: (
      <>
        <p>
          Pilihan pembayaran yang berlaku untuk suatu pesanan ditampilkan pada
          checkout. Jika Midtrans tersedia dan dipilih, data yang diperlukan
          untuk memproses pembayaran—seperti nomor pesanan, jumlah pembayaran,
          nama, email, dan nomor telepon—dapat diteruskan kepada Midtrans.
          Metode transfer bank manual atau metode lain hanya berlaku apabila
          instruksi resminya ditampilkan pada checkout atau detail pesanan.
        </p>
        <p>
          Jika website menampilkan Mock Payment untuk pengujian, metode itu
          hanya simulasi status pembayaran dan bukan transaksi uang sungguhan.
          Jangan mengirim pembayaran di luar instruksi resmi yang tersedia
          untuk pesanan Anda.
        </p>
        <p>
          Untuk menghitung tarif dan mengantarkan pesanan, informasi yang
          diperlukan—termasuk nama penerima, nomor telepon, alamat, dan rincian
          kiriman—dapat diproses oleh layanan pengiriman dan diteruskan kepada
          ekspedisi yang Anda pilih. Pilihan seperti JNE, J&amp;T, SiCepat, atau
          ekspedisi lain hanya tersedia sesuai layanan yang ditampilkan untuk
          alamat tujuan.
        </p>
      </>
    ),
  },
  {
    title: "Cookie dan penyimpanan teknis",
    content: (
      <p>
        Website menggunakan cookie dan penyimpanan teknis yang diperlukan untuk
        autentikasi, menjaga sesi login, menghubungkan keranjang belanja dengan
        sesi Anda, dan mendukung keamanan serta fungsi website. Daftar produk
        yang baru dilihat dapat disimpan secara lokal pada perangkat Anda.
        Apabila penggunaan penyimpanan atau cookie berubah, informasi pada
        kebijakan ini akan diperbarui sesuai praktik yang berlaku.
      </p>
    ),
  },
  {
    title: "Keamanan dan penyimpanan data",
    content: (
      <p>
        M1 Footwear menerapkan langkah pengamanan yang wajar untuk melindungi
        data dari akses, penggunaan, atau pengungkapan yang tidak semestinya.
        Tidak ada metode penyimpanan atau pengiriman data yang dapat dijamin
        sepenuhnya bebas risiko. Data disimpan selama diperlukan untuk
        menjalankan layanan, menyelesaikan transaksi, menangani pertanyaan atau
        keluhan, serta memenuhi kewajiban hukum yang berlaku.
      </p>
    ),
  },
  {
    title: "Permintaan dan hak Anda",
    content: (
      <p>
        Anda dapat menghubungi kami untuk meminta informasi atau akses atas
        data pribadi, memperbaiki data yang tidak akurat, meminta penghapusan
        data jika memenuhi ketentuan yang berlaku, menarik persetujuan apabila
        pemrosesan didasarkan pada persetujuan, atau menyampaikan pertanyaan
        maupun keluhan privasi. Kirim permintaan ke{" "}
        <a
          className="font-medium text-foreground underline underline-offset-2 hover:text-accent"
          href="mailto:m1footwear@gmail.com"
        >
          m1footwear@gmail.com
        </a>
        . Kami mungkin meminta informasi yang wajar untuk memverifikasi
        identitas sebelum menindaklanjuti permintaan.
      </p>
    ),
  },
  {
    title: "Perubahan kebijakan",
    content: (
      <p>
        Kami dapat memperbarui kebijakan ini apabila terdapat perubahan pada
        layanan, sistem, atau ketentuan yang berlaku. Perubahan akan
        dipublikasikan pada halaman ini. Terakhir diperbarui:{" "}
        <time dateTime="2026-12-30">30 Desember 2026</time>.
      </p>
    ),
  },
  {
    title: "Kontak",
    content: (
      <p>
        M1 Footwear
        <br />
        Wonosobo, Jawa Tengah, Indonesia
        <br />
        <a
          className="font-medium text-foreground underline underline-offset-2 hover:text-accent"
          href="mailto:m1footwear@gmail.com"
        >
          m1footwear@gmail.com
        </a>
      </p>
    ),
  },
];

export default function KebijakanPrivasiPage() {
  return (
    <InformationPage
      breadcrumbLabel="Kebijakan Privasi"
      eyebrow="Informasi Legal"
      title="Kebijakan Privasi"
      description="Kebijakan ini menjelaskan data yang digunakan saat Anda mengakses layanan M1 Footwear dan pilihan yang tersedia untuk mengelola data tersebut."
      sections={sections}
    />
  );
}
