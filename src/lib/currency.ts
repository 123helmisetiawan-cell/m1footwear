const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/**
 * Memastikan nilai harga merupakan integer Rupiah non-negatif yang aman.
 */
export function assertValidIdrInteger(amount: number, fieldName = "amountIdr"): number {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`${fieldName} harus berupa bilangan bulat Rupiah >= 0.`);
  }
  return amount;
}

/**
 * Memformat integer Rupiah ke string tampilan Bahasa Indonesia (mis. "Rp 349.000").
 */
export function formatIdr(amountIdr: number): string {
  assertValidIdrInteger(amountIdr);
  return idrFormatter.format(amountIdr);
}

/**
 * Menghitung harga satuan efektif (selalu di server).
 */
export function resolveUnitPriceIdr(
  priceIdr: number,
  discountPriceIdr?: number | null
): { unitPriceIdr: number; discountIdr: number; finalUnitPriceIdr: number } {
  assertValidIdrInteger(priceIdr, "priceIdr");

  if (discountPriceIdr === null || discountPriceIdr === undefined) {
    return {
      unitPriceIdr: priceIdr,
      discountIdr: 0,
      finalUnitPriceIdr: priceIdr,
    };
  }

  assertValidIdrInteger(discountPriceIdr, "discountPriceIdr");
  if (discountPriceIdr > priceIdr) {
    throw new RangeError("discountPriceIdr tidak boleh melebihi priceIdr.");
  }

  return {
    unitPriceIdr: priceIdr,
    discountIdr: priceIdr - discountPriceIdr,
    finalUnitPriceIdr: discountPriceIdr,
  };
}
