import { getPrisma } from "@/lib/prisma";

export async function getUserWishlist(userId: string) {
  const prisma = getPrisma();
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            include: {
              category: { select: { name: true, slug: true } },
              images: { orderBy: { sortOrder: "asc" }, take: 2 },
            },
          },
        },
      },
    },
  });

  if (!wishlist) return [];

  return wishlist.items.map((item) => {
    const img =
      item.product.images.find((i) => i.isPrimary) ?? item.product.images[0] ?? null;
    return {
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      productSlug: item.product.slug,
      categoryName: item.product.category.name,
      basePriceIdr: item.product.basePriceIdr,
      imageUrl: img?.url ?? null,
    };
  });
}

export async function addWishlistItem(userId: string, productId: string) {
  const prisma = getPrisma();
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) {
    throw new Error("Produk tidak ditemukan.");
  }

  const wishlist = await prisma.wishlist.upsert({
    where: { userId },
    update: {},
    create: { userId },
    select: { id: true },
  });

  await prisma.wishlistItem.upsert({
    where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
    update: {},
    create: { wishlistId: wishlist.id, productId },
  });

  return getUserWishlist(userId);
}

export async function removeWishlistItem(userId: string, productId: string) {
  const prisma = getPrisma();
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!wishlist) return [];

  await prisma.wishlistItem.deleteMany({
    where: { wishlistId: wishlist.id, productId },
  });

  return getUserWishlist(userId);
}
