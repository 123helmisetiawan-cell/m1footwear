import { NextResponse } from "next/server";
import { z } from "zod";
import {
  fetchBiteshipRates,
  ShippingServiceError,
} from "@/modules/shipping/biteship";

const estimateSchema = z.object({
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Kode pos Indonesia harus terdiri dari 5 digit angka."),
  weightGrams: z.coerce.number().int().min(100).max(30_000).default(920),
  itemValueIdr: z.coerce.number().int().min(0).max(100_000_000).optional(),
  couriers: z.string().trim().max(80).optional(),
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

  const parsed = estimateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Kode pos tidak valid.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  try {
    const rates = await fetchBiteshipRates({
      destinationPostalCode: parsed.data.postalCode,
      weightGrams: parsed.data.weightGrams,
      itemValueIdr: parsed.data.itemValueIdr,
      couriers: parsed.data.couriers,
    });
    return NextResponse.json(
      {
        postalCode: parsed.data.postalCode,
        provider: "BITESHIP",
        rates,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof ShippingServiceError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          postalCode: parsed.data.postalCode,
        },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Gagal mengambil tarif pengiriman.", code: "SHIPPING_ERROR" },
      { status: 500 }
    );
  }
}
