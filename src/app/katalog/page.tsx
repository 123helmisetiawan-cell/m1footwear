import type { Metadata } from "next";
import { CatalogPageView } from "@/components/catalog/catalog-page-view";
import { queryCatalog } from "@/modules/catalog/repository";
import type { CatalogSortOption } from "@/modules/catalog/types";

export const metadata: Metadata = {
  title: "Katalog Sepatu",
  description:
    "Jelajahi katalog sneakers, formal, running, dan multi-category M1 Footwear. Filter produk berdasarkan kategori, warna, ukuran, dan harga.",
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
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

export default async function KatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const getOne = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : undefined;
  };

  const q = getOne("q") ?? "";
  const category = getOne("kategori") ?? "";
  const color = getOne("warna") ?? "";
  const size = getOne("ukuran") ?? "";
  const minPrice = getOne("min") ?? "";
  const maxPrice = getOne("max") ?? "";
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
    minPrice: parseOptionalNumber(minPrice),
    maxPrice: parseOptionalNumber(maxPrice),
    inStockOnly,
    sort,
    page,
    pageSize: 9,
  });

  return (
    <CatalogPageView
      result={result}
      initialQuery={{
        q,
        category,
        color,
        size,
        minPrice,
        maxPrice,
        inStockOnly,
        sort,
      }}
    />
  );
}
