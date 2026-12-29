import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/catalog/product-card";
import { ProductDetailView } from "@/components/catalog/product-detail-view";
import { RecentlyViewed } from "@/components/catalog/recently-viewed";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildBreadcrumbJsonLd, buildProductJsonLd } from "@/lib/seo";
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
    product.images.find((i) => i.isPrimary) ?? product.images[0] ?? null;

  return {
    title: product.seoTitle ?? product.name,
    description: product.seoDescription ?? product.shortDescription ?? product.description,
    alternates: { canonical: `/produk/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.shortDescription ?? product.description,
      images: primaryImage ? [{ url: primaryImage.url, alt: primaryImage.altText }] : undefined,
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

  const productJsonLd = buildProductJsonLd(product);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Katalog", path: "/katalog" },
    { name: product.category.name, path: `/katalog?kategori=${product.category.slug}` },
    { name: product.name, path: `/produk/${product.slug}` },
  ]);

  return (
    <Container className="py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <Breadcrumb
        items={[
          { label: "Beranda", href: "/" },
          { label: "Katalog", href: "/katalog" },
          {
            label: product.category.name,
            href: `/katalog?kategori=${product.category.slug}`,
          },
          { label: product.name },
        ]}
      />

      <div className="mt-8">
        <ProductDetailView product={product} />
      </div>

      {related.length > 0 ? (
        <section className="mt-20 border-t border-border pt-14">
          <SectionHeading
            eyebrow="Mungkin Anda Suka"
            title="Produk Terkait"
            action={{ label: "Semua Produk", href: "/katalog" }}
          />
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      <RecentlyViewed
        currentSlug={product.slug}
        catalogLookup={catalogAll.items}
      />
    </Container>
  );
}
