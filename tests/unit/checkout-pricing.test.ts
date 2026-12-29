import { describe, expect, it } from "vitest";
import { computeServerOrderTotals } from "@/modules/checkout/pricing";

describe("checkout server pricing", () => {
  it("menghitung ulang subtotal, diskon produk, voucher, ongkir, dan total sebagai integer IDR", () => {
    const totals = computeServerOrderTotals({
      items: [
        { variantId: "v1", priceIdr: 400000, discountPriceIdr: 350000, quantity: 2 },
        { variantId: "v2", priceIdr: 250000, discountPriceIdr: null, quantity: 1 },
      ],
      voucherDiscountIdr: 50000,
      shippingCostIdr: 22000,
      taxRatePercent: 0,
    });

    expect(totals.subtotalIdr).toBe(1050000);
    expect(totals.productDiscountIdr).toBe(100000);
    expect(totals.itemsTotalAfterProductDiscountIdr).toBe(950000);
    expect(totals.voucherDiscountIdr).toBe(50000);
    expect(totals.shippingCostIdr).toBe(22000);
    expect(totals.totalIdr).toBe(922000);
  });

  it("membatasi diskon voucher agar tidak membuat total barang negatif", () => {
    const totals = computeServerOrderTotals({
      items: [{ variantId: "v1", priceIdr: 200000, discountPriceIdr: null, quantity: 1 }],
      voucherDiscountIdr: 500000,
      shippingCostIdr: 18000,
    });
    expect(totals.voucherDiscountIdr).toBe(200000);
    expect(totals.totalIdr).toBe(18000);
  });

  it("menolak manipulasi jumlah <= 0 atau float", () => {
    expect(() =>
      computeServerOrderTotals({
        items: [{ variantId: "v1", priceIdr: 200000, discountPriceIdr: null, quantity: 0 }],
      })
    ).toThrow(RangeError);

    expect(() =>
      computeServerOrderTotals({
        items: [{ variantId: "v1", priceIdr: 200000, discountPriceIdr: null, quantity: 1.5 }],
      })
    ).toThrow(RangeError);

    expect(() => computeServerOrderTotals({ items: [] })).toThrow();
  });
});
