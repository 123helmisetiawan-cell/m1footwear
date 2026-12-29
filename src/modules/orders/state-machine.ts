export const ORDER_STATUSES = [
  "MENUNGGU_PEMBAYARAN",
  "DIBAYAR",
  "DIPROSES",
  "DIKIRIM",
  "SELESAI",
  "DIBATALKAN",
  "KEDALUWARSA",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * Transisi status pesanan sah di server.
 * Alur utama:
 *   MENUNGGU_PEMBAYARAN -> DIBAYAR -> DIPROSES -> DIKIRIM -> SELESAI
 * Status alternatif:
 *   DIBATALKAN atau KEDALUWARSA sesuai aturan bisnis.
 * Catatan pembayaran terlambat (late payment):
 *   KEDALUWARSA -> DIBAYAR hanya diizinkan oleh sumber WEBHOOK setelah
 *   verifikasi ketersediaan stok ulang di transaksi DB (Tahap 5).
 */
const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  MENUNGGU_PEMBAYARAN: ["DIBAYAR", "DIBATALKAN", "KEDALUWARSA"],
  DIBAYAR: ["DIPROSES", "DIBATALKAN"],
  DIPROSES: ["DIKIRIM", "DIBATALKAN"],
  DIKIRIM: ["SELESAI"],
  SELESAI: [],
  DIBATALKAN: [],
  KEDALUWARSA: ["DIBAYAR"],
};

export type TransitionSource = "CUSTOMER" | "ADMIN" | "SYSTEM" | "WEBHOOK";

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
  source: TransitionSource = "ADMIN"
): boolean {
  if (from === to) return false;
  const allowed = ALLOWED_TRANSITIONS[from];
  if (!allowed.includes(to)) return false;

  // Pembayaran setelah kedaluwarsa hanya boleh dipicu rekonsiliasi webhook terverifikasi
  if (from === "KEDALUWARSA" && to === "DIBAYAR") {
    return source === "WEBHOOK";
  }

  // Pelanggan hanya dapat membatalkan pesanan yang belum dibayar
  if (source === "CUSTOMER") {
    return from === "MENUNGGU_PEMBAYARAN" && to === "DIBATALKAN";
  }

  return true;
}

export function assertOrderStatusTransition(
  from: OrderStatus,
  to: OrderStatus,
  source: TransitionSource
): void {
  if (!canTransitionOrderStatus(from, to, source)) {
    throw new Error(
      `Transisi status pesanan tidak sah: ${from} -> ${to} (sumber: ${source}).`
    );
  }
}

/**
 * Menentukan hasil rekonsiliasi ketika webhook pembayaran masuk untuk order KEDALUWARSA.
 */
export function resolveLatePaymentAction(stockStillAvailable: boolean): {
  nextOrderStatus: OrderStatus;
  reconciliationStatus: "DIPROSES_SETELAH_KEDALUWARSA" | "PERLU_REFUND";
} {
  if (stockStillAvailable) {
    return {
      nextOrderStatus: "DIBAYAR",
      reconciliationStatus: "DIPROSES_SETELAH_KEDALUWARSA",
    };
  }
  return {
    nextOrderStatus: "KEDALUWARSA",
    reconciliationStatus: "PERLU_REFUND",
  };
}
