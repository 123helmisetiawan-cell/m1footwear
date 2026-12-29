import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/lib/auth-guards";
import { getIntegrationReadiness } from "@/lib/env";
import { addWishlistItem, getUserWishlist } from "@/modules/wishlist/service";

const addWishlistSchema = z.object({
  productId: z.string().trim().min(1, "productId wajib diisi."),
});

export async function GET() {
  if (!getIntegrationReadiness().auth) {
    return NextResponse.json(
      { error: "Wishlist membutuhkan DATABASE_URL & BETTER_AUTH_SECRET aktif.", code: "AUTH_NOT_CONFIGURED", items: [] },
      { status: 503 }
    );
  }

  try {
    const actor = await requireSession();
    const items = await getUserWishlist(actor.userId);
    return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: "UNAUTHORIZED", items: [] },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat wishlist.", code: "WISHLIST_ERROR" },
      { status: 500 }
    );
  }
}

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

  const parsed = addWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "productId tidak valid.", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  if (!getIntegrationReadiness().auth) {
    return NextResponse.json(
      { error: "Wishlist membutuhkan autentikasi & MySQL aktif.", code: "AUTH_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  try {
    const actor = await requireSession();
    const items = await addWishlistItem(actor.userId, parsed.data.productId);
    return NextResponse.json({ items }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: "UNAUTHORIZED" },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal menyimpan ke wishlist.", code: "WISHLIST_ERROR" },
      { status: 400 }
    );
  }
}
