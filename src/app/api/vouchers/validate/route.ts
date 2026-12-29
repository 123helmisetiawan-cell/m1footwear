import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveCartOwner } from "@/lib/cart-owner";
import { getIntegrationReadiness } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/security";
import { getCartSummary } from "@/modules/cart/service";
import { evaluateVoucher } from "@/modules/vouchers/engine";

const validateVoucherSchema = z.object({
  code: z.string().trim().min(1, "Kode voucher wajib diisi.").max(40),
  guestEmail: z.string().trim().email().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = validateVoucherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Kode tidak valid.", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      { error: "Validasi voucher membutuhkan DATABASE_URL MySQL aktif.", code: "DATABASE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const { owner, userId } = await resolveCartOwner({ createGuestCookieIfMissing: false });
  if (!owner) {
    return NextResponse.json(
      { error: "Keranjang kosong.", code: "EMPTY_CART" },
      { status: 400 }
    );
  }

  const cart = await getCartSummary(owner);
  if (cart.items.length === 0) {
    return NextResponse.json(
      { error: "Keranjang kosong.", code: "EMPTY_CART" },
      { status: 400 }
    );
  }

  const prisma = getPrisma();
  const code = parsed.data.code.toUpperCase();
  const voucher = await prisma.voucher.findUnique({ where: { code } });
  if (!voucher) {
    return NextResponse.json(
      { error: "Kode voucher tidak ditemukan.", code: "VOUCHER_NOT_FOUND" },
      { status: 404 }
    );
  }

  const priorCount =
    userId || parsed.data.guestEmail
      ? await prisma.voucherRedemption.count({
          where: {
            voucherId: voucher.id,
            status: { in: ["RESERVED", "APPLIED"] },
            ...(userId
              ? { userId }
              : { guestEmail: normalizeEmail(parsed.data.guestEmail!) }),
          },
        })
      : 0;

  const evalResult = evaluateVoucher({
    voucher,
    lines: cart.items.map((i) => ({
      categoryId: i.categoryId,
      lineTotalIdr: i.lineTotalIdr,
    })),
    userRedemptionCount: priorCount,
  });

  if (!evalResult.valid) {
    return NextResponse.json(
      { error: evalResult.message, code: evalResult.code },
      { status: 400 }
    );
  }

  return NextResponse.json({
    valid: true,
    voucher: {
      code: evalResult.code,
      discountIdr: evalResult.discountIdr,
    },
  });
}
