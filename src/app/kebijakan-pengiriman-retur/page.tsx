import type { Metadata } from "next";
import Link from "next/link";
import { InformationPage, type InformationSection } from "@/components/information-page";

export const metadata: Metadata = {
  title: "Pengiriman dan Retur",
  description:
    "Pusat informasi pengiriman pesanan, pelacakan, retur, dan penukaran M1 Footwear.",
  alternates: { canonical: "/kebijakan-pengiriman-retur" },
};

const sections: readonly InformationSection[] = [
  {
    title: "Informasi pengiriman",
    content: (
      <p>
        Lihat pilihan layanan dan rincian proses pengiriman pada{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/kebijakan-pengiriman">
          Kebijakan Pengiriman
        </Link>
        .
      </p>
    ),
  },
  {
    title: "Informasi retur dan penukaran",
    content: (
      <p>
        Baca langkah pengajuan dan rincian yang perlu dikonfirmasi pada{" "}
        <Link className="underline underline-offset-2 hover:text-foreground" href="/kebijakan-retur">
          Kebijakan Retur & Penukaran
        </Link>
        . Pengajuan melalui formulir situs belum berarti permintaan disetujui.
      </p>
    ),
  },
];

export default function KebijakanPengirimanReturPage() {
  return (
    <InformationPage
      breadcrumbLabel="Pengiriman & Retur"
      eyebrow="Layanan"
      title="Pengiriman & Retur"
      description="Pilih halaman layanan yang Anda perlukan."
      sections={sections}
    />
  );
}
