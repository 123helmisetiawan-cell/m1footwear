import { describe, expect, it } from "vitest";
import { filterAndSortPreviewProducts } from "@/modules/catalog/repository";
import { PREVIEW_CATALOG_PRODUCTS } from "@/modules/catalog/seed-data";

describe("preview catalog", () => {
  it("shows all available products by default", () => {
    const result = filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, {});

    expect(result.totalCount).toBe(PREVIEW_CATALOG_PRODUCTS.length);
    expect(result.items).toHaveLength(PREVIEW_CATALOG_PRODUCTS.length);
  });

  it("does not reuse a product photo for a different product", () => {
    const owners = new Map<string, string>();

    for (const product of PREVIEW_CATALOG_PRODUCTS) {
      for (const image of product.images) {
        const owner = owners.get(image.url);
        expect(owner, `${image.url} is assigned to ${owner} and ${product.name}`).toBeUndefined();
        owners.set(image.url, product.name);
      }
    }
  });
});
