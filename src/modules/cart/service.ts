import { getPrisma } from "@/lib/prisma";
import { resolveUnitPriceIdr } from "@/lib/currency";
import { mergeCartItems, type CartMergeAdjustment } from "@/modules/cart/merge";

export class CartError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(message: string, code: string, statusCode = 400) {
    super(message);
    this.name = "CartError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface CartItemSummaryDTO {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  categoryId: string;
  categoryName: string;
  sku: string;
  colorName: string;
  colorHex: string;
  sizeCode: string;
  euSize: string;
  imageUrl: string | null;
  unitPriceIdr: number;
  discountIdr: number;
  finalUnitPriceIdr: number;
  quantity: number;
  availableStock: number;
  weightGrams: number;
  lineTotalIdr: number;
}

export interface CartSummaryDTO {
  cartId: string | null;
  items: CartItemSummaryDTO[];
  totalQuantity: number;
  subtotalIdr: number;
  discountIdr: number;
  totalIdr: number;
  totalWeightGrams: number;
}

export type CartOwner =
  | { userId: string; sessionTokenHash?: null }
  | { userId?: null; sessionTokenHash: string };

async function findCartId(owner: CartOwner): Promise<string | null> {
  const prisma = getPrisma();
  const cart = owner.userId
    ? await prisma.cart.findUnique({
        where: { userId: owner.userId },
        select: { id: true },
      })
    : await prisma.cart.findUnique({
        where: { sessionTokenHash: owner.sessionTokenHash! },
        select: { id: true },
      });

  return cart?.id ?? null;
}

async function getOrCreateCartId(owner: CartOwner): Promise<string> {
  const existing = await findCartId(owner);
  if (existing) return existing;

  const prisma = getPrisma();
  const expiresAt = owner.userId
    ? null
    : new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);

  const created = await prisma.cart.create({
    data: {
      userId: owner.userId ?? null,
      sessionTokenHash: owner.sessionTokenHash ?? null,
      expiresAt,
    },
    select: { id: true },
  });

  return created.id;
}

export async function getCartSummary(owner: CartOwner): Promise<CartSummaryDTO> {
  const cartId = await findCartId(owner);
  if (!cartId) {
    return {
      cartId: null,
      items: [],
      totalQuantity: 0,
      subtotalIdr: 0,
      discountIdr: 0,
      totalIdr: 0,
      totalWeightGrams: 0,
    };
  }

  const prisma = getPrisma();
  const rows = await prisma.cartItem.findMany({
    where: { cartId },
    orderBy: { createdAt: "asc" },
    include: {
      variant: {
        include: {
          color: true,
          size: true,
          inventory: true,
          product: {
            include: {
              category: true,
              images: { orderBy: { sortOrder: "asc" }, take: 2 },
            },
          },
        },
      },
    },
  });

  let subtotalIdr = 0;
  let discountIdr = 0;
  let totalQuantity = 0;
  let totalWeightGrams = 0;

  const items: CartItemSummaryDTO[] = rows.map((row) => {
    const v = row.variant;
    const price = resolveUnitPriceIdr(v.priceIdr, v.discountPriceIdr);
    const availableStock = Math.max(
      0,
      (v.inventory?.onHandQty ?? 0) - (v.inventory?.reservedQty ?? 0)
    );
    const weightGrams = v.weightGrams ?? v.product.weightGrams;
    const lineTotalIdr = price.finalUnitPriceIdr * row.quantity;

    subtotalIdr += price.unitPriceIdr * row.quantity;
    discountIdr += price.discountIdr * row.quantity;
    totalQuantity += row.quantity;
    totalWeightGrams += weightGrams * row.quantity;

    const primaryImage =
      v.product.images.find((i) => i.isPrimary) ?? v.product.images[0] ?? null;

    return {
      id: row.id,
      variantId: v.id,
      productId: v.productId,
      productName: v.product.name,
      productSlug: v.product.slug,
      categoryId: v.product.categoryId,
      categoryName: v.product.category.name,
      sku: v.sku,
      colorName: v.color.name,
      colorHex: v.color.hexCode,
      sizeCode: v.size.code,
      euSize: v.size.euSize,
      imageUrl: primaryImage?.url ?? null,
      unitPriceIdr: price.unitPriceIdr,
      discountIdr: price.discountIdr,
      finalUnitPriceIdr: price.finalUnitPriceIdr,
      quantity: row.quantity,
      availableStock,
      weightGrams,
      lineTotalIdr,
    };
  });

  return {
    cartId,
    items,
    totalQuantity,
    subtotalIdr,
    discountIdr,
    totalIdr: subtotalIdr - discountIdr,
    totalWeightGrams,
  };
}

export async function addCartItem(
  owner: CartOwner,
  variantId: string,
  quantity: number
): Promise<CartSummaryDTO> {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new CartError("Jumlah barang harus bilangan bulat >= 1.", "INVALID_QTY", 400);
  }

  const prisma = getPrisma();
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { inventory: true, product: { select: { isActive: true, isPublished: true } } },
  });

  if (!variant || !variant.isActive || !variant.product.isActive || !variant.product.isPublished) {
    throw new CartError("Varian produk tidak ditemukan atau tidak aktif.", "VARIANT_NOT_FOUND", 404);
  }

  const available = Math.max(
    0,
    (variant.inventory?.onHandQty ?? 0) - (variant.inventory?.reservedQty ?? 0)
  );
  if (available <= 0) {
    throw new CartError("Stok ukuran ini sedang habis.", "OUT_OF_STOCK", 409);
  }

  const cartId = await getOrCreateCartId(owner);
  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId, variantId } },
  });

  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  if (nextQuantity > available) {
    throw new CartError(
      `Jumlah melebihi stok tersedia (${available} pasang).`,
      "EXCEEDS_STOCK",
      409
    );
  }

  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId, variantId } },
    update: { quantity: nextQuantity },
    create: { cartId, variantId, quantity: nextQuantity },
  });

  return getCartSummary(owner);
}

export async function updateCartItemQuantity(
  owner: CartOwner,
  itemId: string,
  quantity: number
): Promise<CartSummaryDTO> {
  const cartId = await findCartId(owner);
  if (!cartId) {
    throw new CartError("Keranjang tidak ditemukan.", "CART_NOT_FOUND", 404);
  }

  const prisma = getPrisma();
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId },
    include: { variant: { include: { inventory: true } } },
  });

  if (!item) {
    throw new CartError("Item keranjang tidak ditemukan.", "ITEM_NOT_FOUND", 404);
  }

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
    return getCartSummary(owner);
  }

  const available = Math.max(
    0,
    (item.variant.inventory?.onHandQty ?? 0) - (item.variant.inventory?.reservedQty ?? 0)
  );

  if (quantity > available) {
    throw new CartError(
      `Stok tersisa hanya ${available} pasang.`,
      "EXCEEDS_STOCK",
      409
    );
  }

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity },
  });

  return getCartSummary(owner);
}

export async function removeCartItem(
  owner: CartOwner,
  itemId: string
): Promise<CartSummaryDTO> {
  const cartId = await findCartId(owner);
  if (!cartId) {
    throw new CartError("Keranjang tidak ditemukan.", "CART_NOT_FOUND", 404);
  }

  const prisma = getPrisma();
  await prisma.cartItem.deleteMany({
    where: { id: itemId, cartId },
  });

  return getCartSummary(owner);
}

/**
 * Menggabungkan keranjang tamu ke keranjang akun saat login.
 * Aturan M1: item sama dijumlahkan, dibatasi stok tersedia, dan mengembalikan
 * daftar penyesuaian agar pembeli diberi tahu bila jumlah dikurangi/dihapus.
 */
export async function mergeGuestCartIntoUserCart(input: {
  userId: string;
  guestSessionTokenHash: string;
}): Promise<{ cart: CartSummaryDTO; adjustments: CartMergeAdjustment[] }> {
  const prisma = getPrisma();

  const adjustments = await prisma.$transaction(async (tx) => {
    const guestCart = await tx.cart.findUnique({
      where: { sessionTokenHash: input.guestSessionTokenHash },
      include: { items: true },
    });

    if (!guestCart || guestCart.items.length === 0) {
      return [];
    }

    let userCart = await tx.cart.findUnique({
      where: { userId: input.userId },
      include: { items: true },
    });

    if (!userCart) {
      userCart = await tx.cart.create({
        data: { userId: input.userId },
        include: { items: true },
      });
    }

    const variantIds = Array.from(
      new Set([
        ...guestCart.items.map((i) => i.variantId),
        ...userCart.items.map((i) => i.variantId),
      ])
    );

    const inventories = await tx.inventory.findMany({
      where: { variantId: { in: variantIds } },
      select: { variantId: true, onHandQty: true, reservedQty: true },
    });

    const stockByVariant: Record<string, number> = {};
    for (const inv of inventories) {
      stockByVariant[inv.variantId] = Math.max(0, inv.onHandQty - inv.reservedQty);
    }

    const merged = mergeCartItems(
      guestCart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      userCart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      stockByVariant
    );

    await tx.cartItem.deleteMany({ where: { cartId: userCart.id } });
    if (merged.items.length > 0) {
      await tx.cartItem.createMany({
        data: merged.items.map((item) => ({
          cartId: userCart.id,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      });
    }

    await tx.cart.delete({ where: { id: guestCart.id } });
    return merged.adjustments;
  });

  const cart = await getCartSummary({ userId: input.userId });
  return { cart, adjustments };
}
