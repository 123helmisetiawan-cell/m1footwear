import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requirePermission } from "@/lib/auth-guards";
import { getPrisma } from "@/lib/prisma";

const imageSchema = z.object({
  url: z.string().trim().min(1).max(2000),
  altText: z.string().trim().min(2).max(300),
  angle: z.string().trim().max(80).nullable().optional(),
  colorId: z.string().cuid().nullable().optional(),
  isPrimary: z.boolean().default(false),
  sortOrder: z.number().int().min(1).max(999).default(1),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  const { productId } = await params;
  try {
    await requirePermission("catalog:write");
    const prisma = getPrisma();
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }

    let input: z.infer<typeof imageSchema>;
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "File foto wajib dipilih." }, { status: 400 });
      }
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

      const parsed = imageSchema.safeParse({
        url: `/uploads/products/${filename}`,
        altText: String(formData.get("altText") ?? ""),
        angle: String(formData.get("angle") ?? "") || null,
        colorId: String(formData.get("colorId") ?? "") || null,
        isPrimary: formData.get("isPrimary") === "true",
        sortOrder: Number(formData.get("sortOrder") ?? 0),
      });
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data foto tidak valid." }, { status: 400 });
      }
      input = parsed.data;
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
      }
      const parsed = imageSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data foto tidak valid." }, { status: 400 });
      }
      input = parsed.data;
    }

    const image = await prisma.$transaction(async (tx) => {
      if (input.isPrimary) {
        await tx.productImage.updateMany({
          where: { productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.productImage.create({
        data: { productId, ...input },
      });
    });

    return NextResponse.json(image, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal menambahkan foto produk." }, { status: 500 });
  }
}
