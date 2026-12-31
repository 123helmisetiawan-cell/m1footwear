import type { Metadata } from "next";
import { SizeGuideCalculator } from "@/components/catalog/size-guide-calculator";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Panduan Ukuran",
  description:
    "Tabel ukuran sepatu EU/UK/US M1 Footwear beserta kalkulator rekomendasi berdasarkan panjang dan lebar kaki.",
  alternates: { canonical: "/panduan-ukuran" },
};

export default function PanduanUkuranPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Panduan Ukuran", path: "/panduan-ukuran" },
  ]);

  return (
    <Container size="narrow" className="py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <Breadcrumb
        items={[{ label: "Beranda", href: "/" }, { label: "Panduan Ukuran" }]}
      />

      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Bantuan Ukuran"
          title="Panduan Ukuran M1 Footwear"
          lead="Gunakan kalkulator dan tabel sebagai panduan awal. Ketersediaan ukuran dapat berbeda pada setiap produk; periksa pilihan varian di halaman produk sebelum memesan."
        />
      </div>

      <section className="mt-10">
        <SizeGuideCalculator />
      </section>

      <section className="mt-12 border-t border-border pt-10">
        <h2 className="font-serif text-3xl font-medium text-foreground">
          Cara Mengukur Kaki yang Akurat
        </h2>
        <ol className="mt-5 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted">
          <li>Letakkan selembar kertas putih menempel rata pada dinding.</li>
          <li>
            Berdirilah dengan tumit menyentuh dinding menggunakan kaus kaki yang
            biasa Anda kenakan.
          </li>
          <li>
            Tandai ujung jari kaki terpanjang menggunakan pensil tegak lurus,
            lalu ukur jarak dari tepi kertas ke tanda tersebut dalam sentimeter
            atau milimeter.
          </li>
          <li>
            Ulangi untuk kedua kaki dan gunakan ukuran kaki yang lebih panjang.
          </li>
        </ol>
      </section>
    </Container>
  );
}
