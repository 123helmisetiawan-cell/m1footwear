import { Suspense } from "react";
import { CatalogBrowser } from "@/components/catalog/catalog-browser";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildBreadcrumbJsonLd } from "@/lib/seo";
import type { CatalogQueryResult } from "@/modules/catalog/types";

export interface CatalogPageInitialQuery {
  q: string;
  category: string;
  color: string;
  size: string;
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
  sort: string;
}

export function CatalogPageView({
  result,
  initialQuery,
}: {
  result: CatalogQueryResult;
  initialQuery: CatalogPageInitialQuery;
}) {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Katalog", path: "/katalog" },
  ]);

  return (
    <Container className="py-7 sm:py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <Breadcrumb
        items={[{ label: "Beranda", href: "/" }, { label: "Katalog" }]}
      />

      <div className="mt-4 sm:mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Koleksi Lengkap"
          title="Katalog M1 Footwear"
          lead="Jelajahi seluruh koleksi M1 Footwear. Gunakan filter untuk mempersempit pilihan."
        />
      </div>

      <Suspense fallback={<p className="mt-8 text-sm text-subtle">Memuat katalog...</p>}>
        <CatalogBrowser
          key={JSON.stringify(initialQuery)}
          result={result}
          initialQuery={initialQuery}
        />
      </Suspense>
    </Container>
  );
}
