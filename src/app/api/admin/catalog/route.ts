import { NextResponse } from "next/server";
import { AuthError, requirePermission } from "@/lib/auth-guards";
import { getPrisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requirePermission("catalog:read");
    const prisma = getPrisma();
    const [categories, colors, sizes, products] = await Promise.all([
      prisma.category.findMany({
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      }),
      prisma.color.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
      prisma.size.findMany({ orderBy: [{ sortOrder: "asc" }, { euSize: "asc" }] }),
      prisma.product.findMany({
        orderBy: [{ updatedAt: "desc" }],
        include: {
          category: true,
          variants: {
            include: {
              color: true,
              size: true,
              inventory: true,
              inventoryMovements: {
                take: 5,
                orderBy: { createdAt: "desc" },
              },
            },
          },
          images: { orderBy: { sortOrder: "asc" } },
          models3D: { where: { isActive: true } },
        },
      }),
    ]);

    return NextResponse.json({ categories, colors, sizes, products }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal memuat katalog admin." }, { status: 500 });
  }
}
