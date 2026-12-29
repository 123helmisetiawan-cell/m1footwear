import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/lib/auth-guards";
import { getIntegrationReadiness } from "@/lib/env";
import { removeWishlistItem } from "@/modules/wishlist/service";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ productId: string }> }
) {
  const { productId } = await context.params;

  if (!getIntegrationReadiness().auth) {
    return NextResponse.json(
      { error: "Autentikasi & database belum dikonfigurasi.", code: "AUTH_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  try {
    const actor = await requireSession();
    const items = await removeWishlistItem(actor.userId, productId);
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: "UNAUTHORIZED" },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghapus dari wishlist.", code: "WISHLIST_ERROR" },
      { status: 500 }
    );
  }
}
