import { NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth-guards";
import { getIntegrationReadiness } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { getAuthorizedOrderDetail } from "@/modules/orders/queries";
import {
  canTransitionOrderStatus,
  type OrderStatus,
} from "@/modules/orders/state-machine";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      { error: "DATABASE_URL belum dikonfigurasi.", code: "DATABASE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const guestToken = searchParams.get("token");
  const actor = await getAuthenticatedActor().catch(() => null);

  const authCheck = await getAuthorizedOrderDetail({
    orderNumber,
    actorUserId: actor?.userId ?? null,
    actorRole: actor?.roleKey ?? null,
    guestToken,
  });

  if (!authCheck.found) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin membatalkan pesanan ini." },
      { status: actor ? 403 : 401 }
    );
  }

  const currentStatus = authCheck.order.status as OrderStatus;
  if (!canTransitionOrderStatus(currentStatus, "DIBATALKAN", "CUSTOMER")) {
    return NextResponse.json(
      {
        error: `Pesanan berstatus ${currentStatus} tidak dapat dibatalkan oleh pembeli.`,
        code: "INVALID_TRANSITION",
      },
      { status: 409 }
    );
  }

  const prisma = getPrisma();
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: authCheck.order.id },
      include: {
        reservations: { where: { status: "ACTIVE" } },
        voucherRedemption: true,
      },
    });
    if (!order || order.status !== "MENUNGGU_PEMBAYARAN") return;

    for (const res of order.reservations) {
      const updatedInv = await tx.inventory.update({
        where: { variantId: res.variantId },
        data: {
          reservedQty: { decrement: res.quantity },
          version: { increment: 1 },
        },
        select: { onHandQty: true, reservedQty: true },
      });
      await tx.stockReservation.update({
        where: { id: res.id },
        data: { status: "RELEASED", releasedAt: new Date() },
      });
      await tx.inventoryMovement.create({
        data: {
          variantId: res.variantId,
          type: "RELEASE",
          quantityDelta: res.quantity,
          balanceAfter: updatedInv.onHandQty - updatedInv.reservedQty,
          reason: `Pembatalan pesanan oleh pembeli (${order.orderNumber})`,
          referenceType: "ORDER",
          referenceId: order.id,
          actorId: actor?.userId ?? null,
        },
      });
    }

    if (order.voucherRedemption && order.voucherRedemption.status === "RESERVED") {
      await tx.voucherRedemption.update({
        where: { id: order.voucherRedemption.id },
        data: { status: "RELEASED" },
      });
      await tx.voucher.update({
        where: { id: order.voucherRedemption.voucherId },
        data: { usedCount: { decrement: 1 } },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: { status: "DIBATALKAN", cancelledAt: new Date() },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: "MENUNGGU_PEMBAYARAN",
        toStatus: "DIBATALKAN",
        reason: "Dibatalkan oleh pembeli.",
        source: "CUSTOMER",
        actorId: actor?.userId ?? null,
      },
    });
  });

  return NextResponse.json({ status: "DIBATALKAN" });
}
