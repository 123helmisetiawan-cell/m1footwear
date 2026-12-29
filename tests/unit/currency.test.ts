import { describe, expect, it } from "vitest";
import {
  assertValidIdrInteger,
  formatIdr,
  resolveUnitPriceIdr,
} from "@/lib/currency";

describe("currency (IDR integer)", () => {
  it("menerima integer non-negatif dan menolak float/negatif", () => {
    expect(assertValidIdrInteger(349000)).toBe(349000);
    expect(assertValidIdrInteger(0)).toBe(0);
    expect(() => assertValidIdrInteger(349000.5)).toThrow(RangeError);
    expect(() => assertValidIdrInteger(-1)).toThrow(RangeError);
  });

  it("memformat Rupiah tanpa desimal", () => {
    const formatted = formatIdr(349000);
    expect(formatted).toContain("349.000");
    expect(formatted).toContain("Rp");
  });

  it("menghitung diskon harga satuan dengan aman", () => {
    expect(resolveUnitPriceIdr(450000, null)).toEqual({
      unitPriceIdr: 450000,
      discountIdr: 0,
      finalUnitPriceIdr: 450000,
    });
    expect(resolveUnitPriceIdr(450000, 399000)).toEqual({
      unitPriceIdr: 450000,
      discountIdr: 51000,
      finalUnitPriceIdr: 399000,
    });
    expect(() => resolveUnitPriceIdr(300000, 350000)).toThrow(RangeError);
  });
});
