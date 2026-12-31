import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductPageView } from "@/components/catalog/product-page-view";
import { getProductBySlug, queryCatalog } from "@/modules/catalog/repository";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductBySlug(slug);

  if (!product) {
    return { title: "Produk Tidak Ditemukan" };
  }

  const primaryImage =
    product.images.find((image) => image.isPrimary) ?? product.images[0] ?? null;

  return {
    title: product.seoTitle ?? product.name,
    description:
      product.seoDescription ?? product.shortDescription ?? product.description,
    alternates: { canonical: `/produk/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.shortDescription ?? product.description,
      images: primaryImage
        ? [{ url: primaryImage.url, alt: primaryImage.altText }]
        : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ product, related }, catalogAll] = await Promise.all([
    getProductBySlug(slug),
    queryCatalog({ pageSize: 24 }),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <ProductPageView
      product={product}
      related={related}
      catalogLookup={catalogAll.items}
    />
  );
}
