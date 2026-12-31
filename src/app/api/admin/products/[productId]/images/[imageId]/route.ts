import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requirePermission } from "@/lib/auth-guards";
import { getPrisma } from "@/lib/prisma";

const imageUpdateSchema = z.object({
  url: z.string().trim().min(1).max(2000).optional(),
  altText: z.string().trim().min(2).max(300).optional(),
  angle: z.string().trim().max(80).nullable().optional(),
  colorId: z.string().cuid().nullable().optional(),
  isPrimary: z.boolean().optional(),
    sortOrder: z.number().int().min(1).max(999).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ productId: string; imageId: string }> }
) {
  const { productId, imageId } = await params;

  try {
    await requirePermission("catalog:write");
    const prisma = getPrisma();
    const existing = await prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
    }

    let updates: z.infer<typeof imageUpdateSchema>;
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      let replacementUrl: string | undefined;

      if (file instanceof File && file.size > 0) {
        if (file.size > 5 * 1024 * 1024) {
          return NextResponse.json({ error: "Ukuran foto maksimal 5 MB." }, { status: 400 });
        }
        const allowedTypes: Record<string, string> = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/avif": "avif",
        };
        const extension = allowedTypes[file.type];
        if (!extension) {
          return NextResponse.json({ error: "Format foto harus JPG, PNG, WebP, atau AVIF." }, { status: 400 });
        }
        const uploadDirectory = path.join(process.cwd(), "public", "uploads", "products");
        await mkdir(uploadDirectory, { recursive: true });
        const filename = `${randomUUID()}.${extension}`;
        await writeFile(path.join(uploadDirectory, filename), Buffer.from(await file.arrayBuffer()));
        replacementUrl = `/uploads/products/${filename}`;
      }

      const parsed = imageUpdateSchema.safeParse({
        ...(replacementUrl ? { url: replacementUrl } : {}),
        ...(formData.has("altText") ? { altText: String(formData.get("altText") ?? "") } : {}),
        ...(formData.has("angle") ? { angle: String(formData.get("angle") ?? "") || null } : {}),
        ...(formData.has("colorId") ? { colorId: String(formData.get("colorId") ?? "") || null } : {}),
        ...(formData.has("isPrimary") ? { isPrimary: formData.get("isPrimary") === "on" } : {}),
        ...(formData.has("sortOrder") ? { sortOrder: Number(formData.get("sortOrder") ?? 0) } : {}),
      });
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data foto tidak valid." }, { status: 400 });
      }
      updates = parsed.data;
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
      }
      const parsed = imageUpdateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data foto tidak valid." }, { status: 400 });
      }
      updates = parsed.data;
    }

    const image = await prisma.$transaction(async (tx) => {
      if (updates.isPrimary) {
        await tx.productImage.updateMany({
          where: { productId, isPrimary: true, id: { not: imageId } },
          data: { isPrimary: false },
        });
      }
      return tx.productImage.update({
        where: { id: imageId },
        data: updates,
      });
    });

    if (updates.url && updates.url !== existing.url && existing.url.startsWith("/uploads/products/")) {
      const localFile = path.join(process.cwd(), "public", existing.url.replace(/^\//, ""));
      await unlink(localFile).catch(() => undefined);
    }
    return NextResponse.json(image);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal memperbarui foto produk." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ productId: string; imageId: string }> }
) {
  const { productId, imageId } = await params;
  try {
    await requirePermission("catalog:write");
    const prisma = getPrisma();
    const image = await prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!image) {
      return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
    }
    await prisma.productImage.delete({ where: { id: imageId } });

    if (image.url.startsWith("/uploads/products/")) {
      const localFile = path.join(process.cwd(), "public", image.url.replace(/^\//, ""));
      await unlink(localFile).catch(() => undefined);
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal menghapus foto produk." }, { status: 500 });
  }
}
