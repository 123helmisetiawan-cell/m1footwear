import crypto from "node:crypto";
import { getIntegrationReadiness, getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getPrisma } from "@/lib/prisma";
import {
  generateOpaqueToken,
  hashOpaqueToken,
  normalizeEmail,
} from "@/lib/security";
import type { CartOwner } from "@/modules/cart/service";
import { computeServerOrderTotals } from "@/modules/checkout/pricing";
import {
  createMidtransSnapTransaction,
  MidtransServiceError,
} from "@/modules/payments/midtrans";
import { fetchBiteshipRates } from "@/modules/shipping/biteship";
import { evaluateVoucher } from "@/modules/vouchers/engine";

export class CheckoutError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(message: string, code: string, statusCode = 400) {
    super(message);
    this.name = "CheckoutError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface CheckoutShippingInput {
  recipientName: string;
  recipientPhone: string;
  streetAddress: string;
  subdistrict?: string;
  city: string;
  province: string;
  postalCode: string;
  courierCode: string;
  courierService: string;
}

export interface CreateCheckoutInput {
  owner: CartOwner;
  actorUserId?: string | null;
  guestEmail?: string | null;
  shipping: CheckoutShippingInput;
  voucherCode?: string | null;
  customerNotes?: string | null;
}

export interface CreateCheckoutResult {
  orderId: string;
  orderNumber: string;
  status: "MENUNGGU_PEMBAYARAN";
  subtotalIdr: number;
  discountIdr: number;
  voucherDiscountIdr: number;
  shippingCostIdr: number;
  totalIdr: number;
  paymentExpiresAt: string;
  guestTrackingToken?: string;
  payment: {
    provider: "MIDTRANS";
    snapToken: string | null;
    redirectUrl: string | null;
    note?: string;
  };
}

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `M1-${datePart}-${randPart}`;
}

/**
 * Checkout atomik dengan:
 * - Validasi & kalkulasi ulang harga/diskon/voucher/ongkir di server
 * - Row-level locking MySQL/InnoDB (SELECT ... FOR UPDATE) pada inventory
 * - Reservasi stok berumur 30 menit (selaras Midtrans)
 * - Snapshot permanen di OrderItem
 * - Proteksi race condition pada kuota voucher
 */
export async function createCheckoutOrder(
  input: CreateCheckoutInput
): Promise<CreateCheckoutResult> {
  const env = getServerEnv();
  const prisma = getPrisma();
  const isGuest = !input.actorUserId;
  const normalizedGuestEmail = input.guestEmail
    ? normalizeEmail(input.guestEmail)
    : null;

  if (isGuest && !normalizedGuestEmail) {
    throw new CheckoutError(
      "Email wajib diisi untuk checkout tamu agar tautan pelacakan dapat dikirim.",
      "GUEST_EMAIL_REQUIRED",
      400
    );
  }

  // Ambil keranjang saat ini untuk menghitung berat & memvalidasi tarif Biteship
  const existingCart = input.owner.userId
    ? await prisma.cart.findUnique({
        where: { userId: input.owner.userId },
        include: {
          items: {
            include: {
              variant: { include: { product: { select: { weightGrams: true } } } },
            },
          },
        },
      })
    : await prisma.cart.findUnique({
        where: { sessionTokenHash: input.owner.sessionTokenHash! },
        include: {
          items: {
            include: {
              variant: { include: { product: { select: { weightGrams: true } } } },
            },
          },
        },
      });

  if (!existingCart || existingCart.items.length === 0) {
    throw new CheckoutError("Keranjang belanja masih kosong.", "EMPTY_CART", 400);
  }

  const totalWeightGrams = existingCart.items.reduce(
    (sum, item) =>
      sum +
      (item.variant.weightGrams ?? item.variant.product.weightGrams) *
        item.quantity,
    0
  );

  // Ongkir WAJIB berasal dari provider Biteship (tidak pernah dipercaya dari client)
  const quotes = await fetchBiteshipRates({
    destinationPostalCode: input.shipping.postalCode,
    weightGrams: totalWeightGrams,
    couriers: input.shipping.courierCode,
  });

  const selectedQuote = quotes.find(
    (q) =>
      q.courierCode.toLowerCase() === input.shipping.courierCode.toLowerCase() &&
      q.courierService.toLowerCase() ===
        input.shipping.courierService.toLowerCase()
  );

  if (!selectedQuote) {
    throw new CheckoutError(
      "Layanan kurir yang dipilih tidak tersedia dari Biteship untuk kode pos ini.",
      "SHIPPING_QUOTE_NOT_FOUND",
      400
    );
  }

  const ttlMinutes = env.STOCK_RESERVATION_TTL_MINUTES;
  const now = new Date();
  const paymentExpiresAt = new Date(now.getTime() + ttlMinutes * 60_000);
  const orderNumber = generateOrderNumber();

  let rawGuestToken: string | undefined;
  let guestAccessTokenHash: string | null = null;
  if (isGuest) {
    const hashSecret = env.TOKEN_HASH_SECRET ?? env.BETTER_AUTH_SECRET ?? "";
    if (hashSecret.length < 16) {
      throw new CheckoutError(
        "TOKEN_HASH_SECRET belum dikonfigurasi untuk pesanan tamu.",
        "TOKEN_SECRET_MISSING",
        503
      );
    }
    rawGuestToken = generateOpaqueToken(32);
    guestAccessTokenHash = hashOpaqueToken(rawGuestToken, hashSecret);
  }

  // Transaksi atomik anti-overselling
  const createdOrder = await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { id: existingCart.id },
      include: {
        items: {
          orderBy: { variantId: "asc" }, // urutan konsisten cegah deadlock
          include: {
            variant: {
              include: {
                color: true,
                size: true,
                product: {
                  include: {
                    category: true,
                    images: { orderBy: { sortOrder: "asc" }, take: 2 },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new CheckoutError("Keranjang belanja kosong.", "EMPTY_CART", 400);
    }

    // Lock setiap baris inventory dengan FOR UPDATE agar pembelian bersamaan aman
    for (const item of cart.items) {
      const rows = await tx.$queryRaw<
        Array<{ id: string; onHandQty: number; reservedQty: number; version: number }>
      >`
        SELECT id, \`onHandQty\`, \`reservedQty\`, version
        FROM inventory
        WHERE \`variantId\` = ${item.variantId}
        FOR UPDATE
      `;

      const inv = rows[0];
      if (!inv) {
        throw new CheckoutError(
          `Data stok untuk ${item.variant.sku} tidak ditemukan.`,
          "INVENTORY_MISSING",
          409
        );
      }

      const available = inv.onHandQty - inv.reservedQty;
      if (available < item.quantity) {
        throw new CheckoutError(
          `Stok ${item.variant.product.name} (${item.variant.color.name}, EU ${item.variant.size.euSize}) tersisa ${Math.max(0, available)} pasang.`,
          "INSUFFICIENT_STOCK",
          409
        );
      }
    }

    // Validasi voucher di dalam transaksi (jika ada)
    let voucherId: string | null = null;
    let voucherCodeSnapshot: string | null = null;
    let voucherDiscountIdr = 0;

    if (input.voucherCode?.trim()) {
      const code = input.voucherCode.trim().toUpperCase();
      const voucher = await tx.voucher.findUnique({ where: { code } });
      if (!voucher) {
        throw new CheckoutError("Kode voucher tidak ditemukan.", "VOUCHER_INVALID", 400);
      }

      const priorCount = await tx.voucherRedemption.count({
        where: {
          voucherId: voucher.id,
          status: { in: ["RESERVED", "APPLIED"] },
          ...(input.actorUserId
            ? { userId: input.actorUserId }
            : { guestEmail: normalizedGuestEmail! }),
        },
      });

      const preliminaryLines = cart.items.map((item) => {
        const unit = item.variant.discountPriceIdr ?? item.variant.priceIdr;
        return {
          categoryId: item.variant.product.categoryId,
          lineTotalIdr: unit * item.quantity,
        };
      });

      const evalResult = evaluateVoucher({
        voucher,
        lines: preliminaryLines,
        userRedemptionCount: priorCount,
        now,
      });

      if (!evalResult.valid) {
        throw new CheckoutError(evalResult.message, `VOUCHER_${evalResult.code}`, 400);
      }

      // Update kuota secara kondisional untuk mencegah race condition
      if (voucher.globalQuota !== null) {
        const updated = await tx.voucher.updateMany({
          where: {
            id: voucher.id,
            usedCount: { lt: voucher.globalQuota },
          },
          data: { usedCount: { increment: 1 } },
        });
        if (updated.count === 0) {
          throw new CheckoutError(
            "Kuota voucher baru saja habis.",
            "VOUCHER_GLOBAL_QUOTA_EXHAUSTED",
            409
          );
        }
      } else {
        await tx.voucher.update({
          where: { id: voucher.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      voucherId = voucher.id;
      voucherCodeSnapshot = voucher.code;
      voucherDiscountIdr = evalResult.discountIdr;
    }

    // Hitung ulang total di server (integer IDR)
    const totals = computeServerOrderTotals({
      items: cart.items.map((item) => ({
        variantId: item.variantId,
        priceIdr: item.variant.priceIdr,
        discountPriceIdr: item.variant.discountPriceIdr,
        quantity: item.quantity,
      })),
      voucherDiscountIdr,
      shippingCostIdr: selectedQuote.costIdr,
      taxRatePercent: 0,
    });

    const lineByVariant = new Map(totals.lines.map((l) => [l.variantId, l]));

    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: input.actorUserId ?? null,
        guestEmail: isGuest ? normalizedGuestEmail : null,
        guestAccessTokenHash,
        guestAccessTokenExpiresAt: isGuest
          ? new Date(now.getTime() + 1000 * 60 * 60 * 24 * 60)
          : null,
        status: "MENUNGGU_PEMBAYARAN",
        subtotalIdr: totals.subtotalIdr,
        discountIdr: totals.productDiscountIdr,
        voucherDiscountIdr: totals.voucherDiscountIdr,
        shippingCostIdr: totals.shippingCostIdr,
        taxIdr: totals.taxIdr,
        totalIdr: totals.totalIdr,
        voucherId,
        voucherCodeSnapshot,
        recipientNameSnapshot: input.shipping.recipientName,
        recipientPhoneSnapshot: input.shipping.recipientPhone,
        shippingAddressSnapshot: {
          streetAddress: input.shipping.streetAddress,
          subdistrict: input.shipping.subdistrict ?? null,
          city: input.shipping.city,
          province: input.shipping.province,
          postalCode: input.shipping.postalCode,
          countryCode: "ID",
        },
        shippingProvider: "BITESHIP",
        shippingService: `${selectedQuote.courierCode}:${selectedQuote.courierService}`,
        shippingEtaText: selectedQuote.estimatedDeliveryText,
        customerNotes: input.customerNotes ?? null,
        paymentExpiresAt,
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: null,
        toStatus: "MENUNGGU_PEMBAYARAN",
        reason: "Pesanan dibuat melalui checkout dengan reservasi stok 30 menit.",
        source: "CUSTOMER",
        actorId: input.actorUserId ?? null,
      },
    });

    for (const item of cart.items) {
      const computed = lineByVariant.get(item.variantId)!;
      const primaryImg =
        item.variant.product.images.find((i) => i.isPrimary) ??
        item.variant.product.images[0] ??
        null;

      await tx.orderItem.create({
        data: {
          orderId: order.id,
          variantId: item.variantId,
          productNameSnapshot: item.variant.product.name,
          productSlugSnapshot: item.variant.product.slug,
          skuSnapshot: item.variant.sku,
          colorNameSnapshot: item.variant.color.name,
          sizeCodeSnapshot: item.variant.size.code,
          imageUrlSnapshot: primaryImg?.url ?? null,
          unitPriceIdrSnapshot: computed.unitPriceIdr,
          discountIdrSnapshot: computed.discountIdr,
          finalUnitPriceIdr: computed.finalUnitPriceIdr,
          quantity: item.quantity,
          lineTotalIdr: computed.lineTotalIdr,
        },
      });

      const updatedInv = await tx.inventory.update({
        where: { variantId: item.variantId },
        data: {
          reservedQty: { increment: item.quantity },
          version: { increment: 1 },
        },
        select: { onHandQty: true, reservedQty: true },
      });

      await tx.stockReservation.create({
        data: {
          variantId: item.variantId,
          orderId: order.id,
          quantity: item.quantity,
          status: "ACTIVE",
          expiresAt: paymentExpiresAt,
        },
      });

      await tx.inventoryMovement.create({
        data: {
          variantId: item.variantId,
          type: "RESERVE",
          quantityDelta: -item.quantity,
          balanceAfter: updatedInv.onHandQty - updatedInv.reservedQty,
          reason: `Reservasi checkout ${order.orderNumber}`,
          referenceType: "ORDER",
          referenceId: order.id,
          actorId: input.actorUserId ?? null,
        },
      });
    }

    if (voucherId) {
      await tx.voucherRedemption.create({
        data: {
          voucherId,
          orderId: order.id,
          userId: input.actorUserId ?? null,
          guestEmail: isGuest ? normalizedGuestEmail : null,
          discountIdr: totals.voucherDiscountIdr,
          status: "RESERVED",
        },
      });
    }

    await tx.payment.create({
      data: {
        orderId: order.id,
        provider: "MIDTRANS",
        providerOrderId: order.orderNumber,
        status: "PENDING",
        grossAmountIdr: totals.totalIdr,
        expiresAt: paymentExpiresAt,
      },
    });

    // Kosongkan keranjang setelah pesanan berhasil dibuat
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return order;
  });

  // Buat transaksi Midtrans Snap di luar transaksi DB agar lock singkat
  let snapToken: string | null = null;
  let redirectUrl: string | null = null;
  let paymentNote: string | undefined;

  if (getIntegrationReadiness(env).midtrans) {
    const customerEmail = input.actorUserId
      ? (await prisma.user.findUnique({
          where: { id: input.actorUserId },
          select: { email: true },
        }))?.email
      : normalizedGuestEmail;

    if (!customerEmail) {
      logger.error("Email pelanggan tidak tersedia untuk membuat transaksi Midtrans.", {
        orderNumber: createdOrder.orderNumber,
      });
      paymentNote =
        "Pesanan berhasil dibuat, tetapi email akun tidak tersedia sehingga pembayaran belum dapat dilanjutkan.";
    } else {
      try {
        const snap = await createMidtransSnapTransaction({
          orderNumber: createdOrder.orderNumber,
          grossAmountIdr: createdOrder.totalIdr,
          customerName: input.shipping.recipientName,
          customerEmail,
          customerPhone: input.shipping.recipientPhone,
          expiryMinutes: ttlMinutes,
        });

        snapToken = snap.token;
        redirectUrl = snap.redirectUrl;

        await prisma.payment.update({
          where: { providerOrderId: createdOrder.orderNumber },
          data: { snapToken, redirectUrl },
        });
      } catch (error) {
        logger.error("Gagal membuat token Midtrans Snap.", {
          orderNumber: createdOrder.orderNumber,
          error: error instanceof MidtransServiceError ? error.message : String(error),
        });
        paymentNote =
          "Pesanan dan reservasi stok berhasil dibuat, tetapi token Midtrans gagal dibuat. Silakan coba ulang pembayaran.";
      }
    }
  } else {
    paymentNote =
      "Midtrans Sandbox belum dikonfigurasi. Token Snap belum dibuat.";
  }

  return {
    orderId: createdOrder.id,
    orderNumber: createdOrder.orderNumber,
    status: "MENUNGGU_PEMBAYARAN",
    subtotalIdr: createdOrder.subtotalIdr,
    discountIdr: createdOrder.discountIdr,
    voucherDiscountIdr: createdOrder.voucherDiscountIdr,
    shippingCostIdr: createdOrder.shippingCostIdr,
    totalIdr: createdOrder.totalIdr,
    paymentExpiresAt: createdOrder.paymentExpiresAt.toISOString(),
    guestTrackingToken: rawGuestToken,
    payment: {
      provider: "MIDTRANS",
      snapToken,
      redirectUrl,
      ...(paymentNote ? { note: paymentNote } : {}),
    },
  };
}
