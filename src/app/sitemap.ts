import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";
import { queryCatalog } from "@/modules/catalog/repository";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();
  const catalog = await queryCatalog({ pageSize: 24 });

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/katalog`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/panduan-ukuran`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteUrl}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/kebijakan-pengiriman-retur`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/kebijakan-pengiriman`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/kebijakan-retur`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/kebijakan-privasi`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl}/syarat-ketentuan`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const productRoutes: MetadataRoute.Sitemap = catalog.items.map((product) => ({
    url: `${siteUrl}/produk/${product.slug}`,
    lastModified: product.publishedAt ? new Date(product.publishedAt) : now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...productRoutes];
}
