import { NextResponse } from "next/server";
import { resolveCartOwner } from "@/lib/cart-owner";
import { getIntegrationReadiness } from "@/lib/env";
import { getCartSummary } from "@/modules/cart/service";

export async function GET() {
  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      {
        error: "Keranjang database membutuhkan DATABASE_URL MySQL aktif.",
        code: "DATABASE_NOT_CONFIGURED",
        cart: {
          cartId: null,
          items: [],
          totalQuantity: 0,
          subtotalIdr: 0,
          discountIdr: 0,
          totalIdr: 0,
          totalWeightGrams: 0,
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { owner } = await resolveCartOwner({ createGuestCookieIfMissing: false });
  if (!owner) {
    return NextResponse.json(
      {
        cart: {
          cartId: null,
          items: [],
          totalQuantity: 0,
          subtotalIdr: 0,
          discountIdr: 0,
          totalIdr: 0,
          totalWeightGrams: 0,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const cart = await getCartSummary(owner);
    return NextResponse.json({ cart }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      {
        error: "Layanan keranjang belum tersedia.",
        code: "DATABASE_NOT_CONFIGURED",
        cart: {
          cartId: null,
          items: [],
          totalQuantity: 0,
          subtotalIdr: 0,
          discountIdr: 0,
          totalIdr: 0,
          totalWeightGrams: 0,
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
