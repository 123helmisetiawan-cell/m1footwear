import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/lib/auth-guards";
import { getIntegrationReadiness } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";

export async function GET() {
  if (!getIntegrationReadiness().auth) {
    return NextResponse.json(
      { error: "Autentikasi & database belum dikonfigurasi.", code: "AUTH_NOT_CONFIGURED", orders: [] },
      { status: 503 }
    );
  }

  try {
    const actor = await requireSession();
    const orders = await getPrisma().order.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentReconciliationStatus: true,
        totalIdr: true,
        createdAt: true,
        paymentExpiresAt: true,
        _count: { select: { items: true } },
      },
    });

    return NextResponse.json({ orders }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: "UNAUTHORIZED", orders: [] },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat riwayat pesanan.", code: "ORDERS_LOAD_ERROR" },
      { status: 500 }
    );
  }
}
