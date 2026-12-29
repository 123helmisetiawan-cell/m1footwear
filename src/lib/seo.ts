import type { CatalogProductDTO } from "@/modules/catalog/types";

export function getSiteUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export function buildProductJsonLd(product: CatalogProductDTO) {
  const siteUrl = getSiteUrl();
  const productUrl = `${siteUrl}/produk/${product.slug}`;
  const inStock = product.totalAvailableStock > 0;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.skuPrefix,
    description: product.shortDescription ?? product.description,
    image: product.images.map((img) =>
      img.url.startsWith("http") ? img.url : `${siteUrl}${img.url}`
    ),
    brand: {
      "@type": "Brand",
      name: "M1 Footwear",
    },
    category: product.category.name,
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "IDR",
      price: product.basePriceIdr,
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: ReadonlyArray<{ name: string; path: string }>
) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${siteUrl}${item.path}`,
    })),
  };
}
