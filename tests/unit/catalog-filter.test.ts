import { describe, expect, it } from "vitest";
import { filterAndSortPreviewProducts } from "@/modules/catalog/repository";
import { PREVIEW_CATALOG_PRODUCTS } from "@/modules/catalog/seed-data";

describe("catalog filter and sort", () => {
  it("memfilter berdasarkan kategori dan kata kunci", () => {
    const res = filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, {
      category: "formal",
    });
    expect(res.totalCount).toBe(1);
    expect(res.items[0]?.slug).toBe("m1-monolith-derby");

    const bySearch = filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, {
      q: "oxblood",
    });
    expect(bySearch.totalCount).toBeGreaterThanOrEqual(1);
    expect(bySearch.items.some((p) => p.slug === "m1-studio-oxblood")).toBe(true);
  });

  it("mengurutkan harga terendah ke tertinggi", () => {
    const res = filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, {
      sort: "harga-terendah",
    });
    for (let i = 1; i < res.items.length; i++) {
      expect(res.items[i]!.basePriceIdr).toBeGreaterThanOrEqual(
        res.items[i - 1]!.basePriceIdr
      );
    }
  });

  it("memfilter rentang harga dan stok tersedia per ukuran", () => {
    const res = filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, {
      minPrice: 200000,
      maxPrice: 350000,
      size: "EU41",
      inStockOnly: true,
    });
    expect(res.items.length).toBeGreaterThanOrEqual(1);
    for (const p of res.items) {
      expect(p.basePriceIdr).toBeGreaterThanOrEqual(200000);
      expect(p.basePriceIdr).toBeLessThanOrEqual(350000);
      expect(
        p.variants.some((v) => v.sizeCode === "EU41" && v.availableStock > 0)
      ).toBe(true);
    }
  });

  it("menggunakan kurasi admin saat belum ada transaksi selesai (sort populer)", () => {
    const res = filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, {
      sort: "populer",
    });
    expect(res.hasActualSales).toBe(false);
    expect(res.items[0]?.bestSellerRank).toBe(1);
  });
});
