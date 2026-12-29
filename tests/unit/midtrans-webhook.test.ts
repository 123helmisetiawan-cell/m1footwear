import { describe, expect, it } from "vitest";
import {
  buildMidtransIdempotencyKey,
  computeMidtransSignature,
  isMidtransPaidStatus,
  mapMidtransStatus,
  verifyMidtransSignature,
} from "@/modules/payments/midtrans";

describe("midtrans webhook & signature", () => {
  const serverKey = "SB-Mid-server-TESTKEY123";

  it("memverifikasi signature SHA-512 resmi Midtrans secara akurat", () => {
    const payload = {
      order_id: "M1-20261227-ABC123",
      status_code: "200",
      gross_amount: "371000.00",
    };

    const validSig = computeMidtransSignature({
      orderId: payload.order_id,
      statusCode: payload.status_code,
      grossAmount: payload.gross_amount,
      serverKey,
    });

    expect(
      verifyMidtransSignature({ ...payload, signature_key: validSig }, serverKey)
    ).toBe(true);

    // Manipulasi gross_amount harus gagal
    expect(
      verifyMidtransSignature(
        { ...payload, gross_amount: "1000.00", signature_key: validSig },
        serverKey
      )
    ).toBe(false);

    // Signature salah harus gagal
    expect(
      verifyMidtransSignature(
        { ...payload, signature_key: "deadbeef" },
        serverKey
      )
    ).toBe(false);
  });

  it("menghasilkan idempotency key konsisten untuk event duplikat", () => {
    const event = {
      order_id: "M1-20261227-ABC123",
      transaction_id: "tx-999",
      transaction_status: "settlement",
      status_code: "200",
    };
    expect(buildMidtransIdempotencyKey(event)).toBe(
      "midtrans:M1-20261227-ABC123:tx-999:settlement:200"
    );
  });

  it("memetakan status transaksi Midtrans dengan aman", () => {
    expect(isMidtransPaidStatus(mapMidtransStatus("settlement"))).toBe(true);
    expect(isMidtransPaidStatus(mapMidtransStatus("capture", "accept"))).toBe(true);
    expect(isMidtransPaidStatus(mapMidtransStatus("capture", "challenge"))).toBe(false);
    expect(mapMidtransStatus("expire")).toBe("EXPIRE");
    expect(mapMidtransStatus("cancel")).toBe("CANCEL");
    expect(mapMidtransStatus("deny")).toBe("DENY");
  });
});
