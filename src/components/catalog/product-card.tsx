import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CardBody, CardMedia, EditorialCard } from "@/components/ui/card";
import { Price } from "@/components/ui/price";
import { WishlistToggle } from "@/components/wishlist/wishlist-toggle";
import type { CatalogProductDTO } from "@/modules/catalog/types";

export function ProductCard({ product }: { product: CatalogProductDTO }) {
  const primaryImage =
    product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;
  const secondaryImage =
    product.images.find(
      (img) =>
        img.id !== primaryImage?.id &&
        (!img.colorSlug ||
          !primaryImage?.colorSlug ||
          img.colorSlug === primaryImage.colorSlug)
    ) ?? null;

  const isOutOfStock = product.totalAvailableStock <= 0;

  return (
    <EditorialCard className="relative h-full m1-product-card">
      <Link
        href={`/produk/${product.slug}`}
        className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <CardMedia ratio="3/4" className="m1-card-image-reveal">
          {primaryImage ? (
            <>
              <Image
                src={primaryImage.url}
                alt={primaryImage.altText}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="m1-product-card-image object-cover transition-opacity duration-[var(--duration-slow)] ease-[var(--ease-editorial)] group-hover:opacity-95"
                loading="lazy"
              />
              {secondaryImage ? (
                <Image
                  src={secondaryImage.url}
                  alt={secondaryImage.altText}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="m1-product-card-image object-cover opacity-0 transition-opacity duration-[var(--duration-slow)] ease-[var(--ease-editorial)] group-hover:opacity-100"
                  loading="lazy"
                  decoding="async"
                />
              ) : null}
            </>
          ) : (
            <div className="flex h-full items-end bg-surface-muted p-3 sm:p-5">
              <span className="text-[10px] font-semibold tracking-[0.18em] text-subtle uppercase">
                Foto produk belum tersedia
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
            {isOutOfStock ? (
              <Badge variant="danger">Habis</Badge>
            ) : product.isNewArrival ? (
              <Badge variant="accent">Baru</Badge>
            ) : null}
            {product.hasModel3D ? <Badge variant="outline">3D</Badge> : null}
          </div>
        </CardMedia>

        <CardBody className="p-3 sm:p-5">
          <p className="text-[9px] font-medium tracking-[0.12em] text-subtle uppercase sm:text-[11px] sm:tracking-[0.16em]">
            {product.category.name}
          </p>
          <h3 className="mt-1 line-clamp-2 font-serif text-base leading-snug font-medium text-foreground transition-colors group-hover:text-accent sm:text-xl">
            {product.name}
          </h3>
          {product.shortDescription ? (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
              {product.shortDescription}
            </p>
          ) : null}

          <div className="mt-auto flex items-start justify-between gap-1.5 pt-3 sm:items-center sm:gap-2 sm:pt-4">
            <Price
              amountIdr={product.basePriceIdr}
              compareAtIdr={product.compareAtPriceIdr}
              size="sm"
            />
            <div className="flex shrink-0 items-center gap-1 pt-0.5 sm:pt-0" aria-label={`${product.colors.length} pilihan warna`}>
              {product.colors.slice(0, 3).map((color) => (
                <span
                  key={color.id}
                  title={color.name}
                  className="h-2 w-2 border border-foreground/25 sm:h-2.5 sm:w-2.5"
                  style={{ backgroundColor: color.hexCode }}
                />
              ))}
            </div>
          </div>
        </CardBody>
      </Link>
      <WishlistToggle
        productId={product.id}
        productName={product.name}
        className="absolute top-2 right-2 z-10 h-9 w-9 sm:top-3 sm:right-3"
      />
    </EditorialCard>
  );
}
