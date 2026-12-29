import { describe, expect, it } from "vitest";
import {
  canSubmitReturnRequest,
  canSubmitVerifiedReview,
} from "@/modules/orders/queries";

describe("order return & verified review rules", () => {
  it("hanya mengizinkan retur untuk pesanan DIKIRIM atau SELESAI", () => {
    expect(canSubmitReturnRequest("MENUNGGU_PEMBAYARAN")).toBe(false);
    expect(canSubmitReturnRequest("DIBAYAR")).toBe(false);
    expect(canSubmitReturnRequest("DIBATALKAN")).toBe(false);
    expect(canSubmitReturnRequest("DIKIRIM")).toBe(true);
    expect(canSubmitReturnRequest("SELESAI")).toBe(true);
  });

  it("memastikan ulasan terverifikasi hanya berasal dari pemilik pesanan selesai dan belum diulas", () => {
    expect(
      canSubmitVerifiedReview({
        orderStatus: "SELESAI",
        orderUserId: "u-1",
        actorUserId: "u-1",
        alreadyReviewed: false,
      })
    ).toBe(true);

    // Bukan pemilik pesanan
    expect(
      canSubmitVerifiedReview({
        orderStatus: "SELESAI",
        orderUserId: "u-2",
        actorUserId: "u-1",
        alreadyReviewed: false,
      })
    ).toBe(false);

    // Pesanan belum selesai
    expect(
      canSubmitVerifiedReview({
        orderStatus: "DIKIRIM",
        orderUserId: "u-1",
        actorUserId: "u-1",
        alreadyReviewed: false,
      })
    ).toBe(false);

    // Sudah pernah diulas
    expect(
      canSubmitVerifiedReview({
        orderStatus: "SELESAI",
        orderUserId: "u-1",
        actorUserId: "u-1",
        alreadyReviewed: true,
      })
    ).toBe(false);
  });
});
