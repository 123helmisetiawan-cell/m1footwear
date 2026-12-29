import { describe, expect, it } from "vitest";
import { mergeCartItems } from "@/modules/cart/merge";

describe("cart merge rule", () => {
  it("menjumlahkan item yang sama dan membatasi ke stok tersedia dengan notifikasi", () => {
    const result = mergeCartItems(
      [
        { variantId: "v-a", quantity: 2 },
        { variantId: "v-b", quantity: 1 },
        { variantId: "v-oos", quantity: 1 },
      ],
      [
        { variantId: "v-a", quantity: 3 },
        { variantId: "v-b", quantity: 1 },
      ],
      {
        "v-a": 4,
        "v-b": 5,
        "v-oos": 0,
      }
    );

    expect(result.items).toEqual([
      { variantId: "v-a", quantity: 4 },
      { variantId: "v-b", quantity: 2 },
    ]);
    expect(result.adjustments).toEqual([
      {
        variantId: "v-a",
        requestedQuantity: 5,
        finalQuantity: 4,
        reason: "CAPPED_TO_STOCK",
      },
      {
        variantId: "v-oos",
        requestedQuantity: 1,
        finalQuantity: 0,
        reason: "OUT_OF_STOCK",
      },
    ]);
  });
});
