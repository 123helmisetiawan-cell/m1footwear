import { assertValidIdrInteger } from "@/lib/currency";

export type VoucherTypeValue = "PERCENTAGE" | "FIXED_AMOUNT";

export interface VoucherRuleInput {
  id: string;
  code: string;
  name: string;
  type: VoucherTypeValue;
  value: number;
  maxDiscountIdr: number | null;
  minOrderIdr: number;
  globalQuota: number | null;
  usedCount: number;
  perUserLimit: number;
  categoryId: string | null;
  startsAt: Date;
  endsAt: Date;
  isActive: boolean;
}

export interface VoucherCartLineInput {
  categoryId: string;
  lineTotalIdr: number;
}

export type VoucherFailureCode =
  | "INACTIVE"
  | "NOT_STARTED"
  | "EXPIRED"
  | "GLOBAL_QUOTA_EXHAUSTED"
  | "USER_LIMIT_REACHED"
  | "CATEGORY_NOT_ELIGIBLE"
  | "MIN_ORDER_NOT_MET";

export type VoucherEvaluationResult =
  | {
      valid: true;
      voucherId: string;
      code: string;
      discountIdr: number;
      eligibleSubtotalIdr: number;
    }
  | {
      valid: false;
      code: VoucherFailureCode;
      message: string;
    };

/**
 * Validasi dan kalkulasi diskon voucher di server.
 * Memeriksa status aktif, masa berlaku, kuota global, batas pengguna,
 * cakupan kategori, dan minimum transaksi.
 */
export function evaluateVoucher(input: {
  voucher: VoucherRuleInput;
  lines: readonly VoucherCartLineInput[];
  userRedemptionCount: number;
  now?: Date;
}): VoucherEvaluationResult {
  const { voucher, lines, userRedemptionCount } = input;
  const now = input.now ?? new Date();

  if (!voucher.isActive) {
    return {
      valid: false,
      code: "INACTIVE",
      message: "Voucher sedang tidak aktif.",
    };
  }

  if (now.getTime() < voucher.startsAt.getTime()) {
    return {
      valid: false,
      code: "NOT_STARTED",
      message: "Voucher belum memasuki masa berlaku.",
    };
  }

  if (now.getTime() > voucher.endsAt.getTime()) {
    return {
      valid: false,
      code: "EXPIRED",
      message: "Masa berlaku voucher telah berakhir.",
    };
  }

  if (
    voucher.globalQuota !== null &&
    voucher.usedCount >= voucher.globalQuota
  ) {
    return {
      valid: false,
      code: "GLOBAL_QUOTA_EXHAUSTED",
      message: "Kuota voucher telah habis.",
    };
  }

  if (userRedemptionCount >= voucher.perUserLimit) {
    return {
      valid: false,
      code: "USER_LIMIT_REACHED",
      message: "Anda sudah mencapai batas penggunaan voucher ini.",
    };
  }

  const eligibleLines = voucher.categoryId
    ? lines.filter((line) => line.categoryId === voucher.categoryId)
    : lines;

  if (eligibleLines.length === 0) {
    return {
      valid: false,
      code: "CATEGORY_NOT_ELIGIBLE",
      message: "Voucher tidak berlaku untuk kategori produk di keranjang Anda.",
    };
  }

  const totalSubtotalIdr = lines.reduce(
    (sum, line) => sum + assertValidIdrInteger(line.lineTotalIdr, "lineTotalIdr"),
    0
  );
  const eligibleSubtotalIdr = eligibleLines.reduce(
    (sum, line) => sum + assertValidIdrInteger(line.lineTotalIdr, "lineTotalIdr"),
    0
  );

  if (totalSubtotalIdr < voucher.minOrderIdr) {
    return {
      valid: false,
      code: "MIN_ORDER_NOT_MET",
      message: `Minimum transaksi untuk voucher ini adalah Rp ${voucher.minOrderIdr.toLocaleString("id-ID")}.`,
    };
  }

  let discountIdr = 0;
  if (voucher.type === "PERCENTAGE") {
    const pct = Math.max(0, Math.min(100, voucher.value));
    discountIdr = Math.floor((eligibleSubtotalIdr * pct) / 100);
    if (voucher.maxDiscountIdr !== null) {
      discountIdr = Math.min(discountIdr, voucher.maxDiscountIdr);
    }
  } else {
    discountIdr = assertValidIdrInteger(voucher.value, "voucher.value");
  }

  // Diskon tidak boleh melebihi subtotal yang memenuhi syarat
  discountIdr = Math.min(discountIdr, eligibleSubtotalIdr);

  return {
    valid: true,
    voucherId: voucher.id,
    code: voucher.code,
    discountIdr,
    eligibleSubtotalIdr,
  };
}
