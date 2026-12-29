import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveCartOwner } from "@/lib/cart-owner";
import { getIntegrationReadiness } from "@/lib/env";
import { CheckoutError, createCheckoutOrder } from "@/modules/checkout/service";
import { ShippingServiceError } from "@/modules/shipping/biteship";

const checkoutSchema = z.object({
  guestEmail: z.string().trim().email("Email tamu tidak valid.").optional(),
  shipping: z.object({
    recipientName: z.string().trim().min(2, "Nama penerima wajib diisi.").max(100),
    recipientPhone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{8,20}$/, "Nomor telepon tidak valid."),
    streetAddress: z.string().trim().min(6, "Alamat lengkap wajib diisi.").max(300),
    subdistrict: z.string().trim().max(100).optional(),
    city: z.string().trim().min(2, "Kota wajib diisi.").max(100),
    province: z.string().trim().min(2, "Provinsi wajib diisi.").max(100),
    postalCode: z.string().trim().regex(/^\d{5}$/, "Kode pos harus 5 digit angka."),
    courierCode: z.string().trim().min(2, "Pilih kurir pengiriman.").max(40),
    courierService: z.string().trim().min(1, "Pilih layanan kurir.").max(40),
  }),
  voucherCode: z.string().trim().max(40).optional(),
  customerNotes: z.string().trim().max(400).optional(),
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

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data checkout tidak valid.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      {
        error: "Checkout membutuhkan DATABASE_URL MySQL aktif.",
        code: "DATABASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  const { owner, userId } = await resolveCartOwner({ createGuestCookieIfMissing: false });
  if (!owner) {
    return NextResponse.json(
      { error: "Keranjang belanja kosong.", code: "EMPTY_CART" },
      { status: 400 }
    );
  }

  try {
    const result = await createCheckoutOrder({
      owner,
      actorUserId: userId,
      guestEmail: parsed.data.guestEmail ?? null,
      shipping: parsed.data.shipping,
      voucherCode: parsed.data.voucherCode ?? null,
      customerNotes: parsed.data.customerNotes ?? null,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    if (error instanceof ShippingServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Checkout gagal diproses di server.", code: "CHECKOUT_FAILED" },
      { status: 500 }
    );
  }
}
