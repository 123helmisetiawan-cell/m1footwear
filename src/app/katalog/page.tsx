import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogBrowser } from "@/components/catalog/catalog-browser";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildBreadcrumbJsonLd } from "@/lib/seo";
import { queryCatalog } from "@/modules/catalog/repository";
import type { CatalogSortOption } from "@/modules/catalog/types";

export const metadata: Metadata = {
  title: "Katalog Sepatu",
  description:
    "Jelajahi seluruh koleksi M1 Footwear: sneakers, formal, running, dan multi-category dalam rentang Rp 200.000 – Rp 500.000.",
  alternates: { canonical: "/katalog" },
};

const VALID_SORTS: readonly CatalogSortOption[] = [
  "terbaru",
  "harga-terendah",
  "harga-tertinggi",
  "populer",
];

function parseSort(value: string | undefined): CatalogSortOption {
  if (value && (VALID_SORTS as readonly string[]).includes(value)) {
    return value as CatalogSortOption;
  }
  return "terbaru";
}

function parseOptionalNumber(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export default async function KatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const getOne = (key: string) => {
    const v = sp[key];
    return typeof v === "string" ? v : undefined;
  };

  const q = getOne("q") ?? "";
  const category = getOne("kategori") ?? "";
  const color = getOne("warna") ?? "";
  const size = getOne("ukuran") ?? "";
  const minPriceStr = getOne("min") ?? "";
  const maxPriceStr = getOne("max") ?? "";
  const inStockOnly = getOne("stok") === "1";
  const sort = parseSort(getOne("sort"));
  const parsedPage = Number(getOne("page") ?? "1");
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.floor(parsedPage)
      : 1;

  const result = await queryCatalog({
    q: q || undefined,
    category: category || undefined,
    color: color || undefined,
    size: size || undefined,
    minPrice: parseOptionalNumber(minPriceStr),
    maxPrice: parseOptionalNumber(maxPriceStr),
    inStockOnly,
    sort,
    page,
    pageSize: 9,
  });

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
          key={JSON.stringify({
            q,
            category,
            color,
            size,
            minPriceStr,
            maxPriceStr,
            inStockOnly,
            sort,
            page,
          })}
          result={result}
          initialQuery={{
            q,
            category,
            color,
            size,
            minPrice: minPriceStr,
            maxPrice: maxPriceStr,
            inStockOnly,
            sort,
          }}
        />
      </Suspense>
    </Container>
  );
}
