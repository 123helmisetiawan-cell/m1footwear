import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/lib/auth-guards";
import { getIntegrationReadiness } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { canSubmitVerifiedReview } from "@/modules/orders/queries";

const reviewSchema = z.object({
  orderItemId: z.string().trim().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  comment: z.string().trim().min(8, "Ulasan minimal 8 karakter.").max(1000),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ulasan tidak valid." },
      { status: 400 }
    );
  }

  if (!getIntegrationReadiness().auth) {
    return NextResponse.json(
      { error: "Autentikasi & database belum dikonfigurasi.", code: "AUTH_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  try {
    const actor = await requireSession();
    const prisma = getPrisma();
    const orderItem = await prisma.orderItem.findUnique({
      where: { id: parsed.data.orderItemId },
      include: {
        order: { select: { status: true, userId: true } },
        variant: { select: { productId: true } },
        review: { select: { id: true } },
      },
    });

    if (!orderItem) {
      return NextResponse.json({ error: "Item pesanan tidak ditemukan." }, { status: 404 });
    }

    const eligible = canSubmitVerifiedReview({
      orderStatus: orderItem.order.status,
      orderUserId: orderItem.order.userId,
      actorUserId: actor.userId,
      alreadyReviewed: Boolean(orderItem.review),
    });

    if (!eligible) {
      return NextResponse.json(
        {
          error:
            "Ulasan terverifikasi hanya dapat dikirim satu kali untuk pesanan milik Anda yang sudah Selesai.",
        },
        { status: 403 }
      );
    }

    if (!orderItem.variant?.productId) {
      return NextResponse.json(
        { error: "Produk terkait sudah tidak tersedia untuk diulas." },
        { status: 409 }
      );
    }

    const review = await prisma.productReview.create({
      data: {
        productId: orderItem.variant.productId,
        orderItemId: orderItem.id,
        userId: actor.userId,
        rating: parsed.data.rating,
        title: parsed.data.title ?? null,
        comment: parsed.data.comment,
        isVerifiedPurchase: true,
        status: "PENDING", // Menunggu moderasi admin (Tahap 7)
      },
      select: { id: true, status: true },
    });

    return NextResponse.json(
      {
        review,
        message: "Ulasan terverifikasi dikirim dan menunggu moderasi admin.",
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal menyimpan ulasan." }, { status: 500 });
  }
}
