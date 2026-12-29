import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requirePermission } from "@/lib/auth-guards";
import { getPrisma } from "@/lib/prisma";

const productCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug tidak valid."),
  skuPrefix: z.string().trim().regex(/^[A-Z0-9-]+$/).min(2).max(30),
  categoryId: z.string().cuid(),
  shortDescription: z.string().trim().max(300).nullable().optional(),
  description: z.string().trim().min(10).max(5000),
  material: z.string().trim().max(300).nullable().optional(),
  construction: z.string().trim().max(300).nullable().optional(),
  careInstructions: z.string().trim().max(300).nullable().optional(),
  fitNote: z.string().trim().max(300).nullable().optional(),
  basePriceIdr: z.number().int().min(0).max(100_000_000),
  compareAtPriceIdr: z.number().int().min(0).max(100_000_000).nullable().optional(),
  weightGrams: z.number().int().min(1).max(100_000).default(900),
  isActive: z.boolean().default(true),
  isPublished: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isFeaturedBestSeller: z.boolean().default(false),
  bestSellerRank: z.number().int().min(1).max(100).nullable().optional(),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(300).nullable().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }
  const parsed = productCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." },
      { status: 400 }
    );
  }

  try {
    const actor = await requirePermission("catalog:write");
    const prisma = getPrisma();
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          ...parsed.data,
          publishedAt: parsed.data.isPublished ? new Date() : null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.roleKey,
          action: "PRODUCT_CREATE",
          entityType: "product",
          entityId: created.id,
          after: parsed.data,
        },
      });
      return created;
    });
    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "Slug atau SKU prefix sudah digunakan." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Gagal membuat produk." }, { status: 500 });
  }
}
