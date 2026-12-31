import { resolveAvailableModelUrl } from "@/components/three/model-availability";
import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getPrisma } from "@/lib/prisma";
import {
  PREVIEW_CATALOG_PRODUCTS,
  SEED_CATEGORIES,
  SEED_COLORS,
  SEED_SIZES,
} from "@/modules/catalog/seed-data";
import type {
  CatalogFilterParams,
  CatalogProductDTO,
  CatalogQueryResult,
  CatalogSortOption,
} from "@/modules/catalog/types";

export const DEFAULT_PAGE_SIZE = 12;

let catalogDbCooldownUntil = 0;

export function filterAndSortPreviewProducts(
  products: readonly CatalogProductDTO[],
  params: CatalogFilterParams
): CatalogQueryResult {
  const q = params.q?.trim().toLowerCase() ?? "";
  const category = params.category?.trim().toLowerCase() ?? "";
  const color = params.color?.trim().toLowerCase() ?? "";
  const size = params.size?.trim().toUpperCase() ?? "";
  const sort: CatalogSortOption = params.sort ?? "terbaru";
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(24, Math.max(1, Math.floor(params.pageSize ?? DEFAULT_PAGE_SIZE)));

  const filtered = products.filter((product) => {
    if (q) {
      const hay = `${product.name} ${product.shortDescription ?? ""} ${product.category.name} ${product.colors.map((c) => c.name).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (category && product.category.slug !== category) {
      return false;
    }

    if (color && !product.colors.some((c) => c.slug === color)) {
      return false;
    }

    if (size) {
      const matchingSizeVariant = product.variants.some(
        (v) => v.sizeCode === size && (!params.inStockOnly || v.availableStock > 0)
      );
      if (!matchingSizeVariant) return false;
    }

    if (typeof params.minPrice === "number" && product.basePriceIdr < params.minPrice) {
      return false;
    }

    if (typeof params.maxPrice === "number" && product.basePriceIdr > params.maxPrice) {
      return false;
    }

    if (params.inStockOnly && product.totalAvailableStock <= 0) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case "harga-terendah":
        return a.basePriceIdr - b.basePriceIdr;
      case "harga-tertinggi":
        return b.basePriceIdr - a.basePriceIdr;
      case "populer": {
        const salesDiff = b.soldQuantity - a.soldQuantity;
        if (salesDiff !== 0) return salesDiff;
        const rankA = a.bestSellerRank ?? 999;
        const rankB = b.bestSellerRank ?? 999;
        return rankA - rankB;
      }
      case "terbaru":
      default:
        return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
    }
  });

  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: sorted.slice(start, start + pageSize).map((item) => {
      const resolvedUrl = resolveAvailableModelUrl(
        item.model3DUrl ?? `/models/${item.slug}.glb`
      );
      return {
        ...item,
        hasModel3D: Boolean(resolvedUrl),
        model3DUrl: resolvedUrl,
      };
    }),
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
    dataSource: "preview-catalog",
    hasActualSales: sorted.some((p) => p.soldQuantity > 0),
    availableCategories: [...SEED_CATEGORIES],
    availableColors: [...SEED_COLORS],
    availableSizes: [...SEED_SIZES],
  };
}

function mapPrismaProductToDTO(
  p: {
    id: string;
    name: string;
    slug: string;
    skuPrefix: string;
    shortDescription: string | null;
    description: string;
    material: string | null;
    construction: string | null;
    careInstructions: string | null;
    fitNote: string | null;
    basePriceIdr: number;
    compareAtPriceIdr: number | null;
    isNewArrival: boolean;
    isFeatured: boolean;
    isFeaturedBestSeller: boolean;
    bestSellerRank: number | null;
    publishedAt: Date | null;
    seoTitle: string | null;
    seoDescription: string | null;
    category: {
      id: string;
      name: string;
      slug: string;
      description: string | null;
      imageUrl: string | null;
    };
    images: Array<{
      id: string;
      url: string;
      altText: string;
      angle: string | null;
      isPrimary: boolean;
      color: { slug: string } | null;
    }>;
    models3D: Array<{ id: string; glbUrl: string }>;
    variants: Array<{
      id: string;
      sku: string;
      colorId: string;
      sizeId: string;
      priceIdr: number;
      discountPriceIdr: number | null;
      weightGrams: number | null;
      color: { id: string; name: string; slug: string; hexCode: string };
      size: {
        id: string;
        code: string;
        euSize: string;
        ukSize: string | null;
        usSize: string | null;
        footLengthMm: number;
        sortOrder: number;
      };
      inventory: { onHandQty: number; reservedQty: number } | null;
    }>;
  },
  soldQuantity = 0
): CatalogProductDTO {
  const colorMap = new Map<string, CatalogProductDTO["colors"][number]>();
  const sizeMap = new Map<string, CatalogProductDTO["sizes"][number]>();

  const variants = p.variants.map((v) => {
    colorMap.set(v.color.slug, {
      id: v.color.id,
      name: v.color.name,
      slug: v.color.slug,
      hexCode: v.color.hexCode,
    });
    sizeMap.set(v.size.code, {
      id: v.size.id,
      code: v.size.code,
      euSize: v.size.euSize,
      ukSize: v.size.ukSize,
      usSize: v.size.usSize,
      footLengthMm: v.size.footLengthMm,
      sortOrder: v.size.sortOrder,
    });
    const availableStock = Math.max(
      0,
      (v.inventory?.onHandQty ?? 0) - (v.inventory?.reservedQty ?? 0)
    );
    return {
      id: v.id,
      sku: v.sku,
      colorId: v.colorId,
      colorSlug: v.color.slug,
      colorName: v.color.name,
      colorHex: v.color.hexCode,
      sizeId: v.sizeId,
      sizeCode: v.size.code,
      euSize: v.size.euSize,
      priceIdr: v.priceIdr,
      discountPriceIdr: v.discountPriceIdr,
      availableStock,
      weightGrams: v.weightGrams ?? 900,
    };
  });

  const totalAvailableStock = variants.reduce((sum, v) => sum + v.availableStock, 0);

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    skuPrefix: p.skuPrefix,
    shortDescription: p.shortDescription,
    description: p.description,
    material: p.material,
    construction: p.construction,
    careInstructions: p.careInstructions,
    fitNote: p.fitNote,
    basePriceIdr: p.basePriceIdr,
    compareAtPriceIdr: p.compareAtPriceIdr,
    isNewArrival: p.isNewArrival,
    isFeatured: p.isFeatured,
    isFeaturedBestSeller: p.isFeaturedBestSeller,
    bestSellerRank: p.bestSellerRank,
    hasModel3D: p.models3D.length > 0,
    model3DUrl: p.models3D[0]?.glbUrl ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    category: p.category,
    images: p.images.map((img) => ({
      id: img.id,
      url: img.url,
      altText: img.altText,
      angle: img.angle,
      isPrimary: img.isPrimary,
      colorSlug: img.color?.slug ?? null,
    })),
    colors: [...colorMap.values()],
    sizes: [...sizeMap.values()].sort((a, b) => a.sortOrder - b.sortOrder),
    variants,
    totalAvailableStock,
    soldQuantity,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
  };
}

export async function queryCatalog(
  params: CatalogFilterParams = {}
): Promise<CatalogQueryResult> {
  const env = getServerEnv();

  if (!env.DATABASE_URL || Date.now() < catalogDbCooldownUntil) {
    if (env.NODE_ENV === "production") {
      const message = !env.DATABASE_URL
        ? "Katalog tidak tersedia karena DATABASE_URL belum dikonfigurasi."
        : "Katalog tidak tersedia karena koneksi database sedang dalam masa jeda.";
      logger.error(message);
      throw new Error(message);
    }

    return filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, params);
  }

  try {
    const prisma = getPrisma();
    const page = Math.max(1, Math.floor(params.page ?? 1));
    const pageSize = Math.min(24, Math.max(1, Math.floor(params.pageSize ?? DEFAULT_PAGE_SIZE)));
    const skip = (page - 1) * pageSize;

    const [categories, colors, sizes, rawProducts, completedSales, totalProducts] =
      await Promise.all([
        prisma.category.findMany({
          where: { isActive: true },
          orderBy: { displayOrder: "asc" },
          select: { id: true, name: true, slug: true, description: true, imageUrl: true },
        }),
        prisma.color.findMany({
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true, slug: true, hexCode: true },
        }),
        prisma.size.findMany({
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            code: true,
            euSize: true,
            ukSize: true,
            usSize: true,
            footLengthMm: true,
            sortOrder: true,
          },
        }),
        prisma.product.findMany({
          where: { isActive: true, isPublished: true },
          include: {
            category: {
              select: { id: true, name: true, slug: true, description: true, imageUrl: true },
            },
            images: {
              orderBy: { sortOrder: "asc" },
              include: { color: { select: { slug: true } } },
            },
            models3D: {
              where: { isActive: true },
              select: { id: true, glbUrl: true },
            },
            variants: {
              where: { isActive: true },
              include: {
                color: { select: { id: true, name: true, slug: true, hexCode: true } },
                size: {
                  select: {
                    id: true,
                    code: true,
                    euSize: true,
                    ukSize: true,
                    usSize: true,
                    footLengthMm: true,
                    sortOrder: true,
                  },
                },
                inventory: { select: { onHandQty: true, reservedQty: true } },
              },
            },
          },
          take: pageSize,
          skip,
          orderBy: { publishedAt: "desc" },
        }),
        prisma.orderItem.groupBy({
          by: ["productSlugSnapshot"],
          where: {
            order: { status: "SELESAI" },
          },
          _sum: { quantity: true },
        }),
        prisma.product.aggregate({
          where: { isActive: true, isPublished: true },
          _count: true,
        }),
      ]);

    const soldBySlug = new Map<string, number>();
    for (const row of completedSales) {
      soldBySlug.set(row.productSlugSnapshot, row._sum.quantity ?? 0);
    }

    const dtos = rawProducts.map((p) =>
      mapPrismaProductToDTO(p, soldBySlug.get(p.slug) ?? 0)
    );
    const filtered = filterAndSortPreviewProducts(dtos, params);
    const categoriesWithImages = categories.map((category) => ({
      ...category,
      imageUrl:
        category.imageUrl ??
        SEED_CATEGORIES.find((seedCategory) => seedCategory.slug === category.slug)?.imageUrl ??
        null,
    }));

    const totalCount = Math.min(totalProducts._count, filtered.totalCount);
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    return {
      ...filtered,
      totalCount,
      totalPages,
      dataSource: "database",
      availableCategories: categoriesWithImages,
      availableColors: colors,
      availableSizes: sizes,
    };
  } catch (error) {
    catalogDbCooldownUntil = Date.now() + 5000;
    if (env.NODE_ENV === "production") {
      logger.error("Database katalog tidak dapat dijangkau.", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
    logger.warn("Database katalog tidak dapat dijangkau; menggunakan katalog pratinjau.", {
      error: error instanceof Error ? error.message : String(error),
    });
    return filterAndSortPreviewProducts(PREVIEW_CATALOG_PRODUCTS, params);
  }
}

export async function getProductBySlug(slug: string): Promise<{
  product: CatalogProductDTO | null;
  related: CatalogProductDTO[];
  dataSource: "database" | "preview-catalog";
}> {
  const env = getServerEnv();

  if (!env.DATABASE_URL || Date.now() < catalogDbCooldownUntil) {
    const result = await queryCatalog({ pageSize: 24 });
    const product = result.items.find((item) => item.slug === slug) ?? null;

    if (!product) {
      return { product: null, related: [], dataSource: result.dataSource };
    }

    const related = result.items
      .filter((item) => item.id !== product.id)
      .sort((a, b) => {
        const aSame = a.category.slug === product.category.slug ? 1 : 0;
        const bSame = b.category.slug === product.category.slug ? 1 : 0;
        return bSame - aSame;
      })
      .slice(0, 3);

    return { product, related, dataSource: result.dataSource };
  }

  try {
    const prisma = getPrisma();
    const productRaw = await prisma.product.findUnique({
      where: { slug, isActive: true, isPublished: true },
      include: {
        category: {
          select: { id: true, name: true, slug: true, description: true, imageUrl: true },
        },
        images: {
          orderBy: { sortOrder: "asc" },
          include: { color: { select: { slug: true } } },
        },
        models3D: {
          where: { isActive: true },
          select: { id: true, glbUrl: true },
        },
        variants: {
          where: { isActive: true },
          include: {
            color: { select: { id: true, name: true, slug: true, hexCode: true } },
            size: {
              select: {
                id: true,
                code: true,
                euSize: true,
                ukSize: true,
                usSize: true,
                footLengthMm: true,
                sortOrder: true,
              },
            },
            inventory: { select: { onHandQty: true, reservedQty: true } },
          },
        },
      },
    });

    if (!productRaw) {
      return { product: null, related: [], dataSource: "database" };
    }

    const productDto = mapPrismaProductToDTO(
      productRaw,
      0
    );

    const relatedRaw = await prisma.product.findMany({
      where: {
        slug: { not: slug },
        isActive: true,
        isPublished: true,
        categoryId: productRaw.categoryId,
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true, description: true, imageUrl: true },
        },
        images: {
          orderBy: { sortOrder: "asc" },
          include: { color: { select: { slug: true } } },
        },
        models3D: {
          where: { isActive: true },
          select: { id: true, glbUrl: true },
        },
        variants: {
          where: { isActive: true },
          include: {
            color: { select: { id: true, name: true, slug: true, hexCode: true } },
            size: {
              select: {
                id: true,
                code: true,
                euSize: true,
                ukSize: true,
                usSize: true,
                footLengthMm: true,
                sortOrder: true,
              },
            },
            inventory: { select: { onHandQty: true, reservedQty: true } },
          },
        },
      },
      take: 3,
      orderBy: { publishedAt: "desc" },
    });

    const related = relatedRaw.map((p) => mapPrismaProductToDTO(p, 0));

    return { product: productDto, related, dataSource: "database" };
  } catch (error) {
    catalogDbCooldownUntil = Date.now() + 5000;
    if (env.NODE_ENV === "production") {
      logger.error("Database produk tidak dapat dijangkau.", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
    logger.warn("Database produk tidak dapat dijangkau; menggunakan katalog pratinjau.", {
      error: error instanceof Error ? error.message : String(error),
    });
    const result = await queryCatalog({ pageSize: 24 });
    const product = result.items.find((item) => item.slug === slug) ?? null;

    if (!product) {
      return { product: null, related: [], dataSource: result.dataSource };
    }

    const related = result.items
      .filter((item) => item.id !== product.id)
      .sort((a, b) => {
        const aSame = a.category.slug === product.category.slug ? 1 : 0;
        const bSame = b.category.slug === product.category.slug ? 1 : 0;
        return bSame - aSame;
      })
      .slice(0, 3);

    return { product, related, dataSource: result.dataSource };
  }
}

export async function getHomepageCollections() {
  const result = await queryCatalog({ pageSize: 24, sort: "terbaru" });
  const newArrivals = result.items.filter((p) => p.isNewArrival).slice(0, 4);
  const featured = result.items.filter((p) => p.isFeatured).slice(0, 3);

  const hasActualSales = result.items.some((p) => p.soldQuantity > 0);
  const bestSellers = hasActualSales
    ? [...result.items]
        .sort((a, b) => b.soldQuantity - a.soldQuantity)
        .slice(0, 4)
    : result.items
        .filter((p) => p.isFeaturedBestSeller)
        .sort((a, b) => (a.bestSellerRank ?? 999) - (b.bestSellerRank ?? 999))
        .slice(0, 4);

  return {
    dataSource: result.dataSource,
    hasActualSales,
    categories: result.availableCategories,
    newArrivals,
    featured,
    bestSellers,
  };
}

export async function searchSuggest(query: string, limit = 6) {
  const q = query.trim().toLowerCase();
  if (!q) return { items: [], dataSource: "database" as const };

  const result = await queryCatalog({ q, pageSize: limit });
  return {
    dataSource: result.dataSource,
    items: result.items.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryName: p.category.name,
      basePriceIdr: p.basePriceIdr,
      imageUrl: p.images.find((i) => i.isPrimary)?.url ?? p.images[0]?.url ?? null,
    })),
  };
}
