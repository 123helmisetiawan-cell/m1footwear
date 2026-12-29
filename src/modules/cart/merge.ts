export interface CartMergeItemInput {
  variantId: string;
  quantity: number;
}

export interface CartMergeAdjustment {
  variantId: string;
  requestedQuantity: number;
  finalQuantity: number;
  reason: "CAPPED_TO_STOCK" | "OUT_OF_STOCK";
}

export interface CartMergeResult {
  items: CartMergeItemInput[];
  adjustments: CartMergeAdjustment[];
}

/**
 * Aturan bisnis M1 untuk penggabungan keranjang tamu + akun saat login:
 * - Jumlah item dengan varian sama dijumlahkan.
 * - Dibatasi oleh stok tersedia (availableQty = onHandQty - reservedQty).
 * - Jika stok kosong, item dikeluarkan dan pembeli diberi pemberitahuan.
 * - Jika jumlah dikurangi, pembeli diberi pemberitahuan.
 */
export function mergeCartItems(
  guestItems: readonly CartMergeItemInput[],
  userItems: readonly CartMergeItemInput[],
  availableStockByVariant: Readonly<Record<string, number>>
): CartMergeResult {
  const combined = new Map<string, number>();

  for (const item of [...userItems, ...guestItems]) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      continue;
    }
    combined.set(item.variantId, (combined.get(item.variantId) ?? 0) + item.quantity);
  }

  const items: CartMergeItemInput[] = [];
  const adjustments: CartMergeAdjustment[] = [];

  for (const [variantId, requestedQuantity] of combined.entries()) {
    const rawStock = availableStockByVariant[variantId] ?? 0;
    const availableStock = Math.max(0, Math.floor(rawStock));

    if (availableStock === 0) {
      adjustments.push({
        variantId,
        requestedQuantity,
        finalQuantity: 0,
        reason: "OUT_OF_STOCK",
      });
      continue;
    }

    if (requestedQuantity > availableStock) {
      items.push({ variantId, quantity: availableStock });
      adjustments.push({
        variantId,
        requestedQuantity,
        finalQuantity: availableStock,
        reason: "CAPPED_TO_STOCK",
      });
      continue;
    }

    items.push({ variantId, quantity: requestedQuantity });
  }

  return { items, adjustments };
}
