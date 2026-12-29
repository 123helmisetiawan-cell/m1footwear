import { assertValidIdrInteger, resolveUnitPriceIdr } from "@/lib/currency";

export interface ServerPricingItemInput {
  variantId: string;
  priceIdr: number;
  discountPriceIdr: number | null;
  quantity: number;
}

export interface ComputedOrderLine {
  variantId: string;
  unitPriceIdr: number;
  discountIdr: number;
  finalUnitPriceIdr: number;
  quantity: number;
  lineTotalIdr: number;
  lineDiscountTotalIdr: number;
}

export interface ComputedOrderTotals {
  lines: ComputedOrderLine[];
  subtotalIdr: number;
  productDiscountIdr: number;
  itemsTotalAfterProductDiscountIdr: number;
  voucherDiscountIdr: number;
  shippingCostIdr: number;
  taxIdr: number;
  totalIdr: number;
}

/**
 * Menghitung ulang seluruh nilai transaksi di server menggunakan integer Rupiah.
 * Nilai harga/diskon/total dari client tidak pernah diterima atau dipercaya.
 */
export function computeServerOrderTotals(input: {
  items: readonly ServerPricingItemInput[];
  voucherDiscountIdr?: number;
  shippingCostIdr?: number;
  taxRatePercent?: number;
}): ComputedOrderTotals {
  if (input.items.length === 0) {
    throw new Error("Pesanan harus memiliki minimal satu item.");
  }

  const lines: ComputedOrderLine[] = input.items.map((item) => {
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new RangeError(`Jumlah item untuk varian ${item.variantId} harus >= 1.`);
    }

    const { unitPriceIdr, discountIdr, finalUnitPriceIdr } = resolveUnitPriceIdr(
      item.priceIdr,
      item.discountPriceIdr
    );

    return {
      variantId: item.variantId,
      unitPriceIdr,
      discountIdr,
      finalUnitPriceIdr,
      quantity: item.quantity,
      lineTotalIdr: finalUnitPriceIdr * item.quantity,
      lineDiscountTotalIdr: discountIdr * item.quantity,
    };
  });

  const subtotalIdr = lines.reduce(
    (sum, line) => sum + line.unitPriceIdr * line.quantity,
    0
  );
  const productDiscountIdr = lines.reduce(
    (sum, line) => sum + line.lineDiscountTotalIdr,
    0
  );
  const itemsTotalAfterProductDiscountIdr = subtotalIdr - productDiscountIdr;

  const rawVoucher = assertValidIdrInteger(
    input.voucherDiscountIdr ?? 0,
    "voucherDiscountIdr"
  );
  const voucherDiscountIdr = Math.min(rawVoucher, itemsTotalAfterProductDiscountIdr);

  const shippingCostIdr = assertValidIdrInteger(
    input.shippingCostIdr ?? 0,
    "shippingCostIdr"
  );

  const taxableBase = itemsTotalAfterProductDiscountIdr - voucherDiscountIdr;
  const taxRate = input.taxRatePercent ?? 0;
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 50) {
    throw new RangeError("taxRatePercent tidak valid.");
  }
  const taxIdr = Math.floor((taxableBase * taxRate) / 100);

  const totalIdr = taxableBase + taxIdr + shippingCostIdr;

  return {
    lines,
    subtotalIdr,
    productDiscountIdr,
    itemsTotalAfterProductDiscountIdr,
    voucherDiscountIdr,
    shippingCostIdr,
    taxIdr,
    totalIdr,
  };
}
