import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/lib/auth-guards";
import { clearGuestCartCookie, readGuestCartTokenHash } from "@/lib/cookies";
import { getIntegrationReadiness } from "@/lib/env";
import { mergeGuestCartIntoUserCart } from "@/modules/cart/service";

export async function POST() {
  if (!getIntegrationReadiness().auth) {
    return NextResponse.json(
      { error: "Autentikasi dan database belum dikonfigurasi.", code: "AUTH_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  try {
    const actor = await requireSession();
    const guestHash = await readGuestCartTokenHash();

    if (!guestHash) {
      return NextResponse.json({ merged: false, adjustments: [] });
    }

    const { cart, adjustments } = await mergeGuestCartIntoUserCart({
      userId: actor.userId,
      guestSessionTokenHash: guestHash,
    });

    await clearGuestCartCookie();
    return NextResponse.json({
      merged: true,
      cart,
      adjustments,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: "UNAUTHORIZED" },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Gagal menggabungkan keranjang.", code: "CART_MERGE_ERROR" },
      { status: 500 }
    );
  }
}
