import { NextResponse } from "next/server";
import { z } from "zod";
import { getIntegrationReadiness } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/security";

const newsletterSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  consent: z.literal(true, {
    message: "Persetujuan kebijakan privasi wajib dicentang.",
  }),
  source: z.string().trim().max(64).default("footer"),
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

  const parsed = newsletterSchema.safeParse(body);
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
          "Email valid, namun penyimpanan newsletter membutuhkan DATABASE_URL MySQL aktif.",
        code: "DATABASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  const prisma = getPrisma();
  const normalized = normalizeEmail(parsed.data.email);

  await prisma.newsletterSubscriber.upsert({
    where: { email: normalized },
    update: {
      isActive: true,
      unsubscribedAt: null,
      consentedAt: new Date(),
      consentSource: parsed.data.source,
    },
    create: {
      email: normalized,
      consentedAt: new Date(),
      consentSource: parsed.data.source,
      isActive: true,
    },
  });

  return NextResponse.json(
    {
      status: "subscribed",
      message: "Terima kasih. Alamat email Anda telah terdaftar pada newsletter M1 Footwear.",
    },
    { status: 201 }
  );
}
