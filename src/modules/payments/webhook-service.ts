import crypto from "node:crypto";
import { getServerEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import {
  buildMidtransIdempotencyKey,
  isMidtransPaidStatus,
  mapMidtransStatus,
  midtransWebhookPayloadSchema,
  verifyMidtransSignature,
} from "@/modules/payments/midtrans";
import {
  canTransitionOrderStatus,
  resolveLatePaymentAction,
  type OrderStatus,
} from "@/modules/orders/state-machine";

export interface WebhookProcessResult {
  statusCode: number;
  body: Record<string, unknown>;
}

/**
 * Pemroses webhook Midtrans yang:
 * - Memverifikasi signature SHA-512 resmi secara timing-safe
 * - Mencatat setiap event di PaymentWebhookEvent (idempoten)
 * - Mengabaikan event duplikat tanpa memutasi stok dua kali
 * - Menangani pembayaran terlambat (late payment) sesuai keputusan proyek:
 *   proses jika stok masih ada, jika tidak tandai PERLU_REFUND.
 */
export async function processMidtransWebhook(
  rawBody: unknown
): Promise<WebhookProcessResult> {
  const env = getServerEnv();
  if (!env.MIDTRANS_SERVER_KEY) {
    return {
      statusCode: 503,
      body: {
        error: "MIDTRANS_SERVER_KEY belum dikonfigurasi.",
        code: "MIDTRANS_NOT_CONFIGURED",
      },
    };
  }

  const parsed = midtransWebhookPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      statusCode: 400,
      body: { error: "Payload webhook Midtrans tidak valid.", code: "INVALID_PAYLOAD" },
    };
  }

  const payload = parsed.data;
  const signatureValid = verifyMidtransSignature(payload, env.MIDTRANS_SERVER_KEY);
  const idempotencyKey = buildMidtransIdempotencyKey(payload);
  const payloadHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(payload), "utf8")
    .digest("hex");

  const prisma = getPrisma();

  // Cek duplikat idempoten
  const existingEvent = await prisma.paymentWebhookEvent.findUnique({
    where: { idempotencyKey },
    select: { id: true, processingStatus: true },
  });

  if (existingEvent) {
    return {
      statusCode: 200,
      body: {
        status: "ignored_duplicate",
        idempotencyKey,
      },
    };
  }

  const eventRecord = await prisma.paymentWebhookEvent.create({
    data: {
      provider: "MIDTRANS",
      idempotencyKey,
      eventType: `payment.${payload.transaction_status}`,
      orderNumber: payload.order_id,
      transactionStatus: payload.transaction_status,
      signatureVerified: signatureValid,
      payloadHash,
      payload: payload as object,
      processingStatus: "RECEIVED",
    },
  });

  if (!signatureValid) {
    await prisma.paymentWebhookEvent.update({
      where: { id: eventRecord.id },
      data: {
        processingStatus: "FAILED",
        errorMessage: "Signature SHA-512 Midtrans tidak valid.",
        processedAt: new Date(),
      },
    });
    return {
      statusCode: 401,
      body: { error: "Signature tidak valid.", code: "INVALID_SIGNATURE" },
    };
  }

  const mappedPaymentStatus = mapMidtransStatus(
    payload.transaction_status,
    payload.fraud_status
  );

  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { orderNumber: payload.order_id },
        include: {
          items: true,
          reservations: true,
          voucherRedemption: true,
        },
      });

      if (!order) {
        throw new Error(`Order ${payload.order_id} tidak ditemukan.`);
      }

      // Perbarui catatan Payment
      await tx.payment.update({
        where: { providerOrderId: order.orderNumber },
        data: {
          transactionId: payload.transaction_id ?? undefined,
          paymentType: payload.payment_type ?? undefined,
          status: mappedPaymentStatus,
          paidAt: isMidtransPaidStatus(mappedPaymentStatus)
            ? new Date()
            : undefined,
          rawMeta: payload as object,
        },
      });

      const currentStatus = order.status as OrderStatus;

      if (isMidtransPaidStatus(mappedPaymentStatus)) {
        if (currentStatus === "MENUNGGU_PEMBAYARAN") {
          // Konsumsi reservasi aktif -> kurangi onHandQty & reservedQty
          for (const res of order.reservations) {
            if (res.status !== "ACTIVE") continue;
            const updatedInv = await tx.inventory.update({
              where: { variantId: res.variantId },
              data: {
                onHandQty: { decrement: res.quantity },
                reservedQty: { decrement: res.quantity },
                version: { increment: 1 },
              },
              select: { onHandQty: true, reservedQty: true },
            });

            await tx.stockReservation.update({
              where: { id: res.id },
              data: { status: "CONSUMED", consumedAt: new Date() },
            });

            await tx.inventoryMovement.create({
              data: {
                variantId: res.variantId,
                type: "SALE",
                quantityDelta: 0,
                balanceAfter: updatedInv.onHandQty - updatedInv.reservedQty,
                reason: `Pembayaran diterima untuk ${order.orderNumber}`,
                referenceType: "ORDER",
                referenceId: order.id,
              },
            });
          }

          if (order.voucherRedemption) {
            await tx.voucherRedemption.update({
              where: { id: order.voucherRedemption.id },
              data: { status: "APPLIED" },
            });
          }

          await tx.order.update({
            where: { id: order.id },
            data: { status: "DIBAYAR", paidAt: new Date() },
          });

          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              fromStatus: "MENUNGGU_PEMBAYARAN",
              toStatus: "DIBAYAR",
              reason: `Webhook Midtrans (${payload.transaction_status}).`,
              source: "WEBHOOK",
            },
          });
        } else if (currentStatus === "KEDALUWARSA") {
          // Late payment reconciliation: cek apakah stok masih cukup untuk semua item
          let stockStillAvailable = true;
          for (const item of order.items) {
            if (!item.variantId) {
              stockStillAvailable = false;
              break;
            }
            const rows = await tx.$queryRaw<
              Array<{ onHandQty: number; reservedQty: number }>
            >`
              SELECT \`onHandQty\`, \`reservedQty\`
              FROM inventory
              WHERE \`variantId\` = ${item.variantId}
              FOR UPDATE
            `;
            const inv = rows[0];
            if (!inv || inv.onHandQty - inv.reservedQty < item.quantity) {
              stockStillAvailable = false;
              break;
            }
          }

          const action = resolveLatePaymentAction(stockStillAvailable);

          if (action.reconciliationStatus === "DIPROSES_SETELAH_KEDALUWARSA") {
            for (const item of order.items) {
              if (!item.variantId) continue;
              const updatedInv = await tx.inventory.update({
                where: { variantId: item.variantId },
                data: {
                  onHandQty: { decrement: item.quantity },
                  version: { increment: 1 },
                },
                select: { onHandQty: true, reservedQty: true },
              });
              await tx.inventoryMovement.create({
                data: {
                  variantId: item.variantId,
                  type: "SALE",
                  quantityDelta: -item.quantity,
                  balanceAfter: updatedInv.onHandQty - updatedInv.reservedQty,
                  reason: `Rekonsiliasi pembayaran terlambat ${order.orderNumber}`,
                  referenceType: "ORDER",
                  referenceId: order.id,
                },
              });
            }

            await tx.order.update({
              where: { id: order.id },
              data: {
                status: "DIBAYAR",
                paidAt: new Date(),
                paymentReconciliationStatus: "DIPROSES_SETELAH_KEDALUWARSA",
              },
            });
            await tx.orderStatusHistory.create({
              data: {
                orderId: order.id,
                fromStatus: "KEDALUWARSA",
                toStatus: "DIBAYAR",
                reason: "Pembayaran masuk setelah kedaluwarsa; stok masih tersedia sehingga pesanan diproses.",
                source: "WEBHOOK",
              },
            });
          } else {
            await tx.order.update({
              where: { id: order.id },
              data: {
                paidAt: new Date(),
                paymentReconciliationStatus: "PERLU_REFUND",
              },
            });
            await tx.orderStatusHistory.create({
              data: {
                orderId: order.id,
                fromStatus: "KEDALUWARSA",
                toStatus: "KEDALUWARSA",
                reason: "Pembayaran masuk setelah kedaluwarsa namun stok habis; ditandai PERLU_REFUND.",
                source: "WEBHOOK",
              },
            });
          }
        }
      } else if (
        (mappedPaymentStatus === "EXPIRE" || mappedPaymentStatus === "CANCEL") &&
        currentStatus === "MENUNGGU_PEMBAYARAN"
      ) {
        const nextStatus: OrderStatus =
          mappedPaymentStatus === "EXPIRE" ? "KEDALUWARSA" : "DIBATALKAN";

        if (canTransitionOrderStatus(currentStatus, nextStatus, "WEBHOOK")) {
          for (const res of order.reservations) {
            if (res.status !== "ACTIVE") continue;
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
              data: {
                status: nextStatus === "KEDALUWARSA" ? "EXPIRED" : "RELEASED",
                releasedAt: new Date(),
              },
            });
            await tx.inventoryMovement.create({
              data: {
                variantId: res.variantId,
                type: "RELEASE",
                quantityDelta: res.quantity,
                balanceAfter: updatedInv.onHandQty - updatedInv.reservedQty,
                reason: `Pelepasan stok webhook ${payload.transaction_status} untuk ${order.orderNumber}`,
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
            data: {
              status: nextStatus,
              cancelledAt: nextStatus === "DIBATALKAN" ? new Date() : undefined,
            },
          });

          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              fromStatus: currentStatus,
              toStatus: nextStatus,
              reason: `Webhook Midtrans (${payload.transaction_status}).`,
              source: "WEBHOOK",
            },
          });
        }
      }

      await tx.paymentWebhookEvent.update({
        where: { id: eventRecord.id },
        data: { processingStatus: "PROCESSED", processedAt: new Date() },
      });
    });

    return {
      statusCode: 200,
      body: { status: "processed", idempotencyKey },
    };
  } catch (error) {
    await prisma.paymentWebhookEvent.update({
      where: { id: eventRecord.id },
      data: {
        processingStatus: "FAILED",
        errorMessage: error instanceof Error ? error.message : String(error),
        processedAt: new Date(),
      },
    });
    return {
      statusCode: 500,
      body: { error: "Gagal memproses webhook.", code: "WEBHOOK_PROCESS_ERROR" },
    };
  }
}
