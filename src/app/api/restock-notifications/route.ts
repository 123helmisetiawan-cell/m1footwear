import { NextResponse } from "next/server";
import { z } from "zod";
import { getIntegrationReadiness } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/security";

const restockSchema = z.object({
  variantId: z.string().trim().min(1, "Varian wajib dipilih."),
  email: z.string().trim().email("Masukkan alamat email yang valid."),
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

  const parsed = restockSchema.safeParse(body);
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
        error:
          "Pendaftaran pengingat stok membutuhkan DATABASE_URL MySQL yang aktif.",
        code: "DATABASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  const prisma = getPrisma();
  const normalized = normalizeEmail(parsed.data.email);

  const variant = await prisma.productVariant.findUnique({
    where: { id: parsed.data.variantId },
    select: { id: true },
  });

  if (!variant) {
    return NextResponse.json(
      { error: "Varian produk tidak ditemukan.", code: "VARIANT_NOT_FOUND" },
      { status: 404 }
    );
  }

  await prisma.restockNotification.upsert({
    where: {
      variantId_email: {
        variantId: variant.id,
        email: normalized,
      },
    },
    update: { status: "SUBSCRIBED" },
    create: {
      variantId: variant.id,
      email: normalized,
      status: "SUBSCRIBED",
    },
  });

  return NextResponse.json(
    {
      status: "subscribed",
      message: "Kami akan memberi tahu Anda melalui email ketika ukuran ini tersedia kembali.",
    },
    { status: 201 }
  );
}
