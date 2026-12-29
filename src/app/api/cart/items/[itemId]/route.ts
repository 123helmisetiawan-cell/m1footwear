import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveCartOwner } from "@/lib/cart-owner";
import { getIntegrationReadiness } from "@/lib/env";
import {
  CartError,
  removeCartItem,
  updateCartItemQuantity,
} from "@/modules/cart/service";

const updateQtySchema = z.object({
  quantity: z.coerce.number().int().min(0).max(20),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  const { itemId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = updateQtySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Jumlah barang tidak valid.", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      { error: "DATABASE_URL belum dikonfigurasi.", code: "DATABASE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const { owner } = await resolveCartOwner({ createGuestCookieIfMissing: false });
  if (!owner) {
    return NextResponse.json(
      { error: "Keranjang tidak ditemukan.", code: "CART_NOT_FOUND" },
      { status: 404 }
    );
  }

  try {
    const cart = await updateCartItemQuantity(owner, itemId, parsed.data.quantity);
    return NextResponse.json({ cart });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui jumlah item.", code: "CART_UPDATE_ERROR" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  const { itemId } = await context.params;

  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      { error: "DATABASE_URL belum dikonfigurasi.", code: "DATABASE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const { owner } = await resolveCartOwner({ createGuestCookieIfMissing: false });
  if (!owner) {
    return NextResponse.json(
      { error: "Keranjang tidak ditemukan.", code: "CART_NOT_FOUND" },
      { status: 404 }
    );
  }

  try {
    const cart = await removeCartItem(owner, itemId);
    return NextResponse.json({ cart });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghapus item dari keranjang.", code: "CART_DELETE_ERROR" },
      { status: 500 }
    );
  }
}
