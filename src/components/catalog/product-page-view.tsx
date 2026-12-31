import { ProductCard } from "@/components/catalog/product-card";
import { ProductDetailView } from "@/components/catalog/product-detail-view";
import { RecentlyViewed } from "@/components/catalog/recently-viewed";
import { GsapReveal } from "@/components/motion/gsap-reveal";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildBreadcrumbJsonLd, buildProductJsonLd } from "@/lib/seo";
import type { CatalogProductDTO } from "@/modules/catalog/types";

export interface ProductPageViewProps {
  product: CatalogProductDTO;
  related: CatalogProductDTO[];
  catalogLookup: CatalogProductDTO[];
}

export function ProductPageView({
  product,
  related,
  catalogLookup,
}: {
  product: CatalogProductDTO;
  related: CatalogProductDTO[];
  catalogLookup: CatalogProductDTO[];
}) {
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
          <GsapReveal className="mt-8">
            <div className="m1-stagger grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </GsapReveal>
        </section>
      ) : null}

      <RecentlyViewed
        currentSlug={product.slug}
        catalogLookup={catalogLookup}
      />
    </Container>
  );
}
