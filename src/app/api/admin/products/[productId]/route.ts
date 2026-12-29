import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requirePermission } from "@/lib/auth-guards";
import { getPrisma } from "@/lib/prisma";

const productUpdateSchema = z.object({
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
  isActive: z.boolean(),
  isPublished: z.boolean(),
  isNewArrival: z.boolean(),
  isFeatured: z.boolean(),
  isFeaturedBestSeller: z.boolean(),
  bestSellerRank: z.number().int().min(1).max(100).nullable().optional(),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(300).nullable().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  const { productId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = productUpdateSchema.safeParse(body);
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
      const before = await tx.product.findUnique({ where: { id: productId } });
      if (!before) return null;

      const updated = await tx.product.update({
        where: { id: productId },
        data: {
          ...parsed.data,
          publishedAt: parsed.data.isPublished ? (before.publishedAt ?? new Date()) : null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.roleKey,
          action: "PRODUCT_UPDATE",
          entityType: "product",
          entityId: productId,
          before,
          after: parsed.data,
        },
      });
      return updated;
    });

    if (!product) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json(product);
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
    return NextResponse.json({ error: "Gagal memperbarui produk." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  const { productId } = await params;
  try {
    const actor = await requirePermission("catalog:write");
    const prisma = getPrisma();
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true, variants: { select: { id: true } } },
    });
    if (!product) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }
    if (product.variants.length > 0) {
      await prisma.product.update({
        where: { id: productId },
        data: { isActive: false, isPublished: false, publishedAt: null },
      });
    } else {
      await prisma.product.delete({ where: { id: productId } });
    }
    await prisma.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.roleKey,
        action: "PRODUCT_DELETE",
        entityType: "product",
        entityId: productId,
        before: { id: product.id, name: product.name },
      },
    });
    return NextResponse.json({
      deleted: product.variants.length === 0,
      archived: product.variants.length > 0,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal menghapus produk." }, { status: 500 });
  }
}
