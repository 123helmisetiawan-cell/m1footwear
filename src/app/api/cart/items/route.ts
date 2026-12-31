import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveCartOwner } from "@/lib/cart-owner";
import { getIntegrationReadiness } from "@/lib/env";
import { logger } from "@/lib/logger";
import { isDatabaseUnavailableError } from "@/lib/prisma-errors";
import { addCartItem, CartError } from "@/modules/cart/service";

const addItemSchema = z.object({
  variantId: z.string().trim().min(1, "variantId wajib diisi."),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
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

  const parsed = addItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Input tidak valid.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      {
        error: "Menambahkan ke keranjang membutuhkan DATABASE_URL MySQL aktif.",
        code: "DATABASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const { owner } = await resolveCartOwner({ createGuestCookieIfMissing: true });
    if (!owner) {
      return NextResponse.json(
        { error: "Gagal menginisialisasi sesi keranjang.", code: "CART_INIT_FAILED" },
        { status: 500 }
      );
    }

    const cart = await addCartItem(owner, parsed.data.variantId, parsed.data.quantity);
    return NextResponse.json({ cart }, { status: 201 });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    if (isDatabaseUnavailableError(error)) {
      logger.error("Database tidak tersedia saat menambahkan item ke keranjang.", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      return NextResponse.json(
        {
          error:
            "Layanan keranjang sementara tidak dapat terhubung ke database. Silakan coba kembali setelah koneksi pulih.",
          code: "DATABASE_UNAVAILABLE",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menambahkan item ke keranjang.", code: "CART_ADD_ERROR" },
      { status: 500 }
    );
  }
}
