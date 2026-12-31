import Image from "next/image";
import Link from "next/link";
import { ProductCard } from "@/components/catalog/product-card";
import { GsapReveal } from "@/components/motion/gsap-reveal";
import { ScrollParallax } from "@/components/motion/scroll-parallax";
import { TiltCardFrame } from "@/components/motion/tilt-card";
import { Product3DViewer } from "@/components/three/product-3d-viewer";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ArrowRightIcon } from "@/components/ui/icons";
import { formatIdr } from "@/lib/currency";
import type {
  CatalogCategoryDTO,
  CatalogProductDTO,
} from "@/modules/catalog/types";

export interface HomePageData {
  heroModelUrl: string | null;
  hasActualSales: boolean;
  categories: CatalogCategoryDTO[];
  newArrivals: CatalogProductDTO[];
  featured: CatalogProductDTO[];
  bestSellers: CatalogProductDTO[];
}

export function HomePage({
  heroModelUrl,
  hasActualSales,
  categories,
  newArrivals,
  featured,
  bestSellers,
}: HomePageData) {
  const heroPrimary = featured[0] ?? newArrivals[0] ?? null;
  const promotion =
    [...featured, ...newArrivals, ...bestSellers].find(
      (product) =>
        product.compareAtPriceIdr !== null &&
        product.compareAtPriceIdr > product.basePriceIdr
    ) ?? null;
  const shownNewArrivals = newArrivals.filter(
    (product) => product.id !== promotion?.id
  );
  const newArrivalIds = new Set(shownNewArrivals.map((product) => product.id));
  const curatedProducts = [...featured, ...bestSellers]
    .filter(
      (product, index, collection) =>
        !newArrivalIds.has(product.id) &&
        product.id !== promotion?.id &&
        collection.findIndex((candidate) => candidate.id === product.id) ===
          index
    )
    .slice(0, 4);

  return (
    <div>
      <section className="border-b border-border bg-background">
        <Container className="py-6 sm:py-10 lg:py-16">
          <div className="grid gap-7 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="order-2 lg:order-1 lg:col-span-5">
              <p className="text-[10px] font-semibold tracking-[0.22em] text-accent uppercase sm:text-[11px] sm:tracking-[0.24em]">
                M1 Footwear
              </p>
              <h1 className="m1-text-reveal mt-3 font-serif text-4xl leading-[1.02] font-medium tracking-tight text-foreground sm:mt-4 sm:text-5xl lg:text-[length:var(--text-display)]">
                Temukan sepatu untuk aktivitas Anda.
              </h1>
              <p className="m1-text-reveal m1-text-reveal-delay mt-4 max-w-md text-[13px] leading-relaxed text-muted sm:mt-5 sm:text-sm md:text-[15px]">
                Jelajahi kategori sneakers, formal, dan running. Harga, pilihan
                varian, serta ketersediaan ditampilkan pada setiap produk.
              </p>

              <div className="mt-6 flex flex-wrap gap-2.5 sm:mt-8 sm:gap-3">
                <ButtonLink href="/katalog" variant="primary" size="lg">
                  <span>Jelajahi Katalog</span>
                  <ArrowRightIcon width={14} height={14} />
                </ButtonLink>
                <ButtonLink href="/panduan-ukuran" variant="secondary" size="lg">
                  Panduan Ukuran
                </ButtonLink>
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-7">
              <div className="relative">
                <Product3DViewer
                  modelUrl={heroModelUrl}
                  posterUrl="/images/products/hero-editorial.jpg"
                  posterAlt="M1 Footwear — sneaker minimalis charcoal di atas balok travertine"
                  productName="M1 Footwear Hero"
                  aspectClassName="aspect-[16/10]"
                  enableScrollRotation
                  enableScrollParallax
                  priorityPoster
                />
                {heroPrimary ? (
                  <div className="mt-2 flex items-center justify-between gap-3 border border-border bg-surface px-3 py-2.5 text-xs sm:px-4">
                    <span className="shrink-0 text-[9px] tracking-[0.16em] text-subtle uppercase sm:text-[10px] sm:tracking-[0.18em]">
                      Sorotan Koleksi
                    </span>
                    <Link
                      href={`/produk/${heroPrimary.slug}`}
                      className="editorial-link truncate font-medium text-foreground hover:text-accent"
                    >
                      {heroPrimary.name}
                    </Link>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <nav
        aria-label="Jelajahi kategori"
        className="border-b border-border-muted bg-surface"
      >
        <Container className="flex items-center gap-5 overflow-x-auto py-3 sm:gap-8">
          <span className="shrink-0 text-[10px] font-semibold tracking-[0.16em] text-subtle uppercase">
            Kategori
          </span>
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/katalog?kategori=${category.slug}`}
              className="editorial-link shrink-0 text-xs font-medium text-foreground transition-colors hover:text-accent"
            >
              {category.name}
            </Link>
          ))}
        </Container>
      </nav>

      {shownNewArrivals.length > 0 ? (
        <section className="py-10 sm:py-14 lg:py-[var(--section-space-y)]">
          <Container>
            <GsapReveal>
              <SectionHeading
                eyebrow="Rilis Terbaru"
                title="Koleksi Terbaru"
                lead="Siluet terbaru yang ditambahkan ke jajaran M1 Footwear."
                action={{
                  label: "Semua Produk",
                  href: "/katalog?sort=terbaru",
                }}
              />
              <div className="m1-stagger mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-4">
                {shownNewArrivals.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </GsapReveal>
          </Container>
        </section>
      ) : null}

      {promotion ? (
        <section className="border-y border-border bg-surface-inverse py-10 text-inverse sm:py-14">
          <Container>
            <GsapReveal>
              <div className="grid gap-7 md:grid-cols-2 md:items-center md:gap-12">
                <div className="relative aspect-[4/3] overflow-hidden bg-surface-muted">
                  {promotion.images[0] ? (
                    <ScrollParallax className="absolute inset-[-4%_0]">
                      <Image
                        src={
                          promotion.images.find((image) => image.isPrimary)?.url ??
                          promotion.images[0].url
                        }
                        alt={
                          promotion.images.find((image) => image.isPrimary)
                            ?.altText ?? promotion.images[0].altText
                        }
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="object-contain p-6 sm:p-10"
                      />
                    </ScrollParallax>
                  ) : null}
                </div>
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.22em] text-inverse-muted uppercase">
                    Harga Promo
                  </p>
                  <h2 className="mt-3 font-serif text-3xl leading-tight font-medium sm:text-4xl">
                    {promotion.name}
                  </h2>
                  <p className="mt-2 text-sm text-inverse-muted">
                    {promotion.category.name}
                  </p>
                  <div className="mt-5 flex flex-wrap items-baseline gap-3">
                    <span className="font-medium tabular-nums">
                      {formatIdr(promotion.basePriceIdr)}
                    </span>
                    <span className="text-sm text-inverse-muted line-through tabular-nums">
                      {formatIdr(promotion.compareAtPriceIdr!)}
                    </span>
                  </div>
                  <ButtonLink
                    href={`/produk/${promotion.slug}`}
                    variant="secondary"
                    size="md"
                    className="mt-6 border-inverse text-inverse hover:bg-inverse hover:text-foreground"
                  >
                    Lihat Produk
                    <ArrowRightIcon width={14} height={14} />
                  </ButtonLink>
                </div>
              </div>
            </GsapReveal>
          </Container>
        </section>
      ) : null}

      <section className="border-y border-border bg-surface py-10 sm:py-14 lg:py-[var(--section-space-y)]">
        <Container>
          <GsapReveal>
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
              <GsapReveal className="relative aspect-[4/5] overflow-hidden border border-border bg-surface-muted sm:aspect-[3/4] lg:col-span-6 m1-image-reveal">
                <ScrollParallax className="absolute inset-[-4%_0]">
                  <Image
                    src="/images/products/campaign-lifestyle.jpg"
                    alt="Editorial campaign M1 Footwear di tangga beton arsitektural"
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                    loading="lazy"
                  />
                </ScrollParallax>
              </GsapReveal>

              <div className="lg:col-span-5 lg:col-start-8">
                <p className="text-[10px] font-semibold tracking-[0.22em] text-accent uppercase sm:text-[11px] sm:tracking-[0.24em]">
                  Jelajahi M1
                </p>
                <h2 className="mt-3 font-serif text-[length:var(--text-h1)] leading-[1.06] font-medium text-foreground">
                  Pilih produk sesuai kebutuhan Anda.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted md:mt-5 md:text-[15px]">
                  Bandingkan deskripsi, pilihan warna dan ukuran, harga, serta
                  ketersediaan pada halaman produk sebelum melanjutkan ke
                  checkout.
                </p>
                <div className="mt-6 flex flex-wrap gap-2.5 sm:mt-8 sm:gap-3">
                  <ButtonLink
                    href="/katalog?kategori=multi-category"
                    variant="primary"
                    size="md"
                  >
                    Lihat Multi-Category
                  </ButtonLink>
                  <ButtonLink
                    href="/katalog?kategori=formal"
                    variant="secondary"
                    size="md"
                  >
                    Koleksi Formal
                  </ButtonLink>
                </div>
              </div>
            </div>
          </GsapReveal>
        </Container>
      </section>

      <section className="py-10 sm:py-14 lg:py-[var(--section-space-y)]">
        <Container>
          <GsapReveal>
            <SectionHeading
              eyebrow="Telusuri Berdasarkan Kategori"
              title="Temukan Gaya Anda"
              action={{ label: "Lihat Semua", href: "/katalog" }}
            />
            <div className="m1-stagger mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-4">
              {categories.map((category) => (
                <TiltCardFrame key={category.id} className="h-full">
                  <Link
                    href={`/katalog?kategori=${category.slug}`}
                    className="group flex h-full flex-col border border-border bg-surface transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <div className="relative aspect-square w-full overflow-hidden border-b border-border bg-surface-muted sm:aspect-[4/3]">
                      {category.imageUrl ? (
                        <Image
                          src={category.imageUrl}
                          alt={`Kategori ${category.name} M1 Footwear`}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-contain p-2 transition-transform duration-[var(--duration-slow)] ease-[var(--ease-editorial)] group-hover:scale-[1.035] sm:p-4"
                          loading="lazy"
                        />
                      ) : null}
                    </div>
                    <div className="flex flex-1 items-center justify-between gap-2 p-3 sm:p-4">
                      <div className="min-w-0">
                        <h3 className="truncate font-serif text-base font-medium text-foreground transition-colors group-hover:text-accent sm:text-xl">
                          {category.name}
                        </h3>
                        {category.description ? (
                          <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-muted sm:text-xs">
                            {category.description}
                          </p>
                        ) : null}
                      </div>
                      <ArrowRightIcon
                        width={15}
                        height={15}
                        className="shrink-0 text-foreground transition-transform duration-[var(--duration-fast)] group-hover:translate-x-1 group-hover:text-accent"
                      />
                    </div>
                  </Link>
                </TiltCardFrame>
              ))}
            </div>
          </GsapReveal>
        </Container>
      </section>

      {curatedProducts.length > 0 ? (
        <section className="border-t border-border bg-surface py-10 sm:py-14 lg:py-[var(--section-space-y)]">
          <Container>
            <GsapReveal>
              <SectionHeading
                eyebrow={hasActualSales ? "Paling Diminati" : "Kurasi M1"}
                title={
                  hasActualSales ? "Pilihan Pelanggan" : "Pilihan Unggulan"
                }
                lead="Pilihan M1 untuk melengkapi koleksi dan rutinitas harian Anda."
                action={{ label: "Jelajahi Katalog", href: "/katalog" }}
              />
              <div className="m1-stagger mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-4">
                {curatedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </GsapReveal>
          </Container>
        </section>
      ) : null}

      <section className="border-t border-border py-10 sm:py-14 lg:py-[var(--section-space-y)]">
        <Container>
          <GsapReveal>
            <div className="grid gap-7 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-5">
                <p className="text-[10px] font-semibold tracking-[0.22em] text-accent uppercase sm:text-[11px] sm:tracking-[0.24em]">
                  Informasi Produk
                </p>
                <h2 className="mt-3 font-serif text-[length:var(--text-h1)] leading-[1.06] font-medium text-foreground">
                  Temukan detail sebelum memilih.
                </h2>
              </div>

              <div className="flex flex-col gap-4 lg:col-span-6 lg:col-start-7">
                <p className="text-sm leading-relaxed text-muted md:text-[15px]">
                  Telusuri katalog berdasarkan kategori, lalu buka halaman
                  produk untuk melihat harga, pilihan warna dan ukuran, serta
                  stok yang tercatat.
                </p>
                <p className="text-sm leading-relaxed text-muted md:text-[15px]">
                  Rincian pesanan, pilihan layanan pengiriman, dan total biaya
                  dapat ditinjau kembali pada proses checkout sebelum pesanan
                  dibuat.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="border border-border px-3 py-1.5 text-[10px] font-medium text-muted sm:text-xs">
                    Harga dalam Rupiah (IDR)
                  </span>
                  <span className="border border-border px-3 py-1.5 text-[10px] font-medium text-muted sm:text-xs">
                    Detail tersedia per produk
                  </span>
                </div>
              </div>
            </div>
          </GsapReveal>
        </Container>
      </section>

      <section className="border-t border-border bg-surface py-10 sm:py-14 lg:py-[var(--section-space-y)]">
        <Container>
          <GsapReveal>
            <SectionHeading
              eyebrow="Layanan Pelanggan"
              title="Belanja dengan Pasti"
              lead="Panduan ukuran, informasi pengiriman, dan status pesanan tersedia saat Anda membutuhkannya."
              action={{ label: "Pusat Bantuan", href: "/faq" }}
            />
            <div className="mt-6 grid gap-3 sm:mt-8 md:grid-cols-3 md:gap-5">
              {[
                {
                  eyebrow: "Panduan Ukuran",
                  title: "Pilih Ukuran dengan Yakin",
                  description:
                    "Gunakan tabel dan kalkulator ukuran sebelum memilih siluet.",
                  href: "/panduan-ukuran",
                  cta: "Cek Panduan",
                },
                {
                  eyebrow: "Status Pesanan",
                  title: "Lacak Pesanan Anda",
                  description:
                    "Periksa status pesanan melalui akun atau halaman pelacakan.",
                  href: "/lacak-pesanan",
                  cta: "Lacak Pesanan",
                },
                {
                  eyebrow: "Pengiriman & Retur",
                  title: "Ketahui Ketentuannya",
                  description:
                    "Baca kebijakan pengiriman, pengembalian, dan penukaran ukuran.",
                  href: "/kebijakan-pengiriman-retur",
                  cta: "Baca Kebijakan",
                },
              ].map((card) => (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group flex flex-col justify-between border border-border bg-background p-4 transition-colors hover:border-border-strong sm:p-6"
                >
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-accent uppercase sm:text-[11px] sm:tracking-[0.18em]">
                      {card.eyebrow}
                    </p>
                    <h3 className="mt-2.5 font-serif text-xl font-medium text-foreground transition-colors group-hover:text-accent sm:mt-3 sm:text-2xl">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-muted">
                      {card.description}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.12em] text-foreground uppercase group-hover:text-accent sm:mt-6 sm:text-xs">
                    <span>{card.cta}</span>
                    <ArrowRightIcon
                      width={14}
                      height={14}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </GsapReveal>
        </Container>
      </section>
    </div>
  );
}
