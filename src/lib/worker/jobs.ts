import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getPrisma } from "@/lib/prisma";

export type WorkerRunnerMode = "VPS_WORKER" | "VERCEL_CRON" | "MANUAL";

export interface JobRunResult {
  jobName: string;
  runnerMode: WorkerRunnerMode;
  status: "SUCCEEDED" | "FAILED";
  processedCount: number;
  skipped?: boolean;
  reason?: string;
}

/**
 * Job pelepasan reservasi stok yang melewati TTL 30 menit (selaras Midtrans).
 * Berjalan identik di mode VPS worker maupun Vercel Cron endpoint.
 */
export async function runReleaseExpiredReservationsJob(
  runnerMode: WorkerRunnerMode
): Promise<JobRunResult> {
  const env = getServerEnv();
  const jobName = "release_expired_reservations";

  if (!env.DATABASE_URL) {
    logger.warn("Job dilewati karena DATABASE_URL belum dikonfigurasi.", {
      jobName,
      runnerMode,
    });
    return {
      jobName,
      runnerMode,
      status: "SUCCEEDED",
      processedCount: 0,
      skipped: true,
      reason: "DATABASE_URL belum dikonfigurasi.",
    };
  }

  const prisma = getPrisma();
  const execLog = await prisma.jobExecutionLog.create({
    data: {
      jobName,
      runnerMode,
      status: "RUNNING",
    },
  });

  try {
    const now = new Date();
    const expiredOrders = await prisma.order.findMany({
      where: {
        status: "MENUNGGU_PEMBAYARAN",
        paymentExpiresAt: { lte: now },
      },
      select: { id: true, orderNumber: true },
      take: 100,
    });

    let processedCount = 0;

    for (const target of expiredOrders) {
      await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: target.id },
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
            data: { status: "EXPIRED", releasedAt: now },
          });

          await tx.inventoryMovement.create({
            data: {
              variantId: res.variantId,
              type: "RELEASE",
              quantityDelta: res.quantity,
              balanceAfter: updatedInv.onHandQty - updatedInv.reservedQty,
              reason: `Reservasi kedaluwarsa otomatis (${order.orderNumber})`,
              referenceType: "ORDER",
              referenceId: order.id,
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
          data: { status: "KEDALUWARSA" },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: "MENUNGGU_PEMBAYARAN",
            toStatus: "KEDALUWARSA",
            reason: "Melewati batas waktu pembayaran (30 menit); reservasi stok dilepas.",
            source: "SYSTEM",
          },
        });

        processedCount += 1;
      });
    }

    await prisma.jobExecutionLog.update({
      where: { id: execLog.id },
      data: {
        status: "SUCCEEDED",
        finishedAt: new Date(),
        processedCount,
      },
    });

    logger.info("Job pelepasan reservasi selesai.", {
      jobName,
      runnerMode,
      processedCount,
    });

    return {
      jobName,
      runnerMode,
      status: "SUCCEEDED",
      processedCount,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.jobExecutionLog.update({
      where: { id: execLog.id },
      data: {
        status: "FAILED",
        finishedAt: new Date(),
        errorMessage: message,
      },
    });

    logger.error("Job pelepasan reservasi gagal.", {
      jobName,
      runnerMode,
      error: message,
    });

    return {
      jobName,
      runnerMode,
      status: "FAILED",
      processedCount: 0,
      reason: message,
    };
  }
}

export const JOB_REGISTRY = {
  release_expired_reservations: runReleaseExpiredReservationsJob,
} as const;
