import { describe, expect, it } from "vitest";
import { evaluateVoucher, type VoucherRuleInput } from "@/modules/vouchers/engine";

const now = new Date("2026-12-27T10:00:00.000Z");

const baseVoucher: VoucherRuleInput = {
  id: "v-1",
  code: "M1HEMAT10",
  name: "Diskon 10%",
  type: "PERCENTAGE",
  value: 10,
  maxDiscountIdr: 40000,
  minOrderIdr: 300000,
  globalQuota: 100,
  usedCount: 12,
  perUserLimit: 1,
  categoryId: null,
  startsAt: new Date("2026-12-01T00:00:00.000Z"),
  endsAt: new Date("2027-01-31T23:59:59.000Z"),
  isActive: true,
};

describe("voucher engine", () => {
  it("menghitung diskon persentase dengan batas maxDiscountIdr", () => {
    const res = evaluateVoucher({
      voucher: baseVoucher,
      lines: [{ categoryId: "cat-sneakers", lineTotalIdr: 500000 }],
      userRedemptionCount: 0,
      now,
    });
    expect(res).toEqual({
      valid: true,
      voucherId: "v-1",
      code: "M1HEMAT10",
      discountIdr: 40000,
      eligibleSubtotalIdr: 500000,
    });
  });

  it("menghitung diskon nominal tetap dan membatasinya ke subtotal", () => {
    const res = evaluateVoucher({
      voucher: {
        ...baseVoucher,
        type: "FIXED_AMOUNT",
        value: 50000,
        minOrderIdr: 0,
        maxDiscountIdr: null,
      },
      lines: [{ categoryId: "cat-formal", lineTotalIdr: 30000 }],
      userRedemptionCount: 0,
      now,
    });
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.discountIdr).toBe(30000);
    }
  });

  it("menolak voucher nonaktif, belum mulai, dan kedaluwarsa", () => {
    expect(
      evaluateVoucher({
        voucher: { ...baseVoucher, isActive: false },
        lines: [{ categoryId: "cat-1", lineTotalIdr: 400000 }],
        userRedemptionCount: 0,
        now,
      })
    ).toMatchObject({ valid: false, code: "INACTIVE" });

    expect(
      evaluateVoucher({
        voucher: { ...baseVoucher, startsAt: new Date("2027-01-01T00:00:00Z") },
        lines: [{ categoryId: "cat-1", lineTotalIdr: 400000 }],
        userRedemptionCount: 0,
        now,
      })
    ).toMatchObject({ valid: false, code: "NOT_STARTED" });

    expect(
      evaluateVoucher({
        voucher: { ...baseVoucher, endsAt: new Date("2026-12-20T00:00:00Z") },
        lines: [{ categoryId: "cat-1", lineTotalIdr: 400000 }],
        userRedemptionCount: 0,
        now,
      })
    ).toMatchObject({ valid: false, code: "EXPIRED" });
  });

  it("menolak saat kuota global habis, batas user tercapai, min order kurang, atau kategori tidak cocok", () => {
    expect(
      evaluateVoucher({
        voucher: { ...baseVoucher, globalQuota: 10, usedCount: 10 },
        lines: [{ categoryId: "cat-1", lineTotalIdr: 400000 }],
        userRedemptionCount: 0,
        now,
      })
    ).toMatchObject({ valid: false, code: "GLOBAL_QUOTA_EXHAUSTED" });

    expect(
      evaluateVoucher({
        voucher: baseVoucher,
        lines: [{ categoryId: "cat-1", lineTotalIdr: 400000 }],
        userRedemptionCount: 1,
        now,
      })
    ).toMatchObject({ valid: false, code: "USER_LIMIT_REACHED" });

    expect(
      evaluateVoucher({
        voucher: baseVoucher,
        lines: [{ categoryId: "cat-1", lineTotalIdr: 200000 }],
        userRedemptionCount: 0,
        now,
      })
    ).toMatchObject({ valid: false, code: "MIN_ORDER_NOT_MET" });

    expect(
      evaluateVoucher({
        voucher: { ...baseVoucher, categoryId: "cat-running" },
        lines: [{ categoryId: "cat-formal", lineTotalIdr: 450000 }],
        userRedemptionCount: 0,
        now,
      })
    ).toMatchObject({ valid: false, code: "CATEGORY_NOT_ELIGIBLE" });
  });
});
