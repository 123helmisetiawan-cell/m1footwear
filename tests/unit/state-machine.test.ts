import { describe, expect, it } from "vitest";
import {
  assertOrderStatusTransition,
  canTransitionOrderStatus,
  resolveLatePaymentAction,
} from "@/modules/orders/state-machine";

describe("order state machine", () => {
  it("mengizinkan alur utama MENUNGGU_PEMBAYARAN -> DIBAYAR -> DIPROSES -> DIKIRIM -> SELESAI", () => {
    expect(canTransitionOrderStatus("MENUNGGU_PEMBAYARAN", "DIBAYAR", "WEBHOOK")).toBe(true);
    expect(canTransitionOrderStatus("DIBAYAR", "DIPROSES", "ADMIN")).toBe(true);
    expect(canTransitionOrderStatus("DIPROSES", "DIKIRIM", "ADMIN")).toBe(true);
    expect(canTransitionOrderStatus("DIKIRIM", "SELESAI", "SYSTEM")).toBe(true);
  });

  it("menolak transisi melompat atau tidak sah", () => {
    expect(canTransitionOrderStatus("MENUNGGU_PEMBAYARAN", "DIKIRIM", "ADMIN")).toBe(false);
    expect(canTransitionOrderStatus("SELESAI", "DIBATALKAN", "ADMIN")).toBe(false);
    expect(canTransitionOrderStatus("DIBATALKAN", "DIBAYAR", "ADMIN")).toBe(false);
    expect(() =>
      assertOrderStatusTransition("MENUNGGU_PEMBAYARAN", "SELESAI", "ADMIN")
    ).toThrow(/tidak sah/);
  });

  it("mengizinkan KEDALUWARSA -> DIBAYAR hanya dari webhook terverifikasi", () => {
    expect(canTransitionOrderStatus("KEDALUWARSA", "DIBAYAR", "WEBHOOK")).toBe(true);
    expect(canTransitionOrderStatus("KEDALUWARSA", "DIBAYAR", "ADMIN")).toBe(false);
    expect(canTransitionOrderStatus("KEDALUWARSA", "DIBAYAR", "CUSTOMER")).toBe(false);
  });

  it("membatasi aksi CUSTOMER hanya membatalkan pesanan belum dibayar", () => {
    expect(canTransitionOrderStatus("MENUNGGU_PEMBAYARAN", "DIBATALKAN", "CUSTOMER")).toBe(true);
    expect(canTransitionOrderStatus("DIBAYAR", "DIBATALKAN", "CUSTOMER")).toBe(false);
  });

  it("menentukan tindakan pembayaran setelah kedaluwarsa berdasarkan stok", () => {
    expect(resolveLatePaymentAction(true)).toEqual({
      nextOrderStatus: "DIBAYAR",
      reconciliationStatus: "DIPROSES_SETELAH_KEDALUWARSA",
    });
    expect(resolveLatePaymentAction(false)).toEqual({
      nextOrderStatus: "KEDALUWARSA",
      reconciliationStatus: "PERLU_REFUND",
    });
  });
});
