import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requirePermission } from "@/lib/auth-guards";
import { getPrisma } from "@/lib/prisma";

const querySchema = z.enum(["minggu", "bulan", "tahun"]).default("bulan");
const PAID_STATUSES = ["DIBAYAR", "DIPROSES", "DIKIRIM", "SELESAI"] as const;
const ORDER_STATUSES = [
  "MENUNGGU_PEMBAYARAN",
  ...PAID_STATUSES,
  "DIBATALKAN",
  "KEDALUWARSA",
] as const;

function getPeriodStart(period: z.infer<typeof querySchema>, now: Date) {
  const start = new Date(now);
  if (period === "minggu") start.setDate(start.getDate() - 6);
  else if (period === "bulan") start.setDate(start.getDate() - 29);
  else start.setMonth(start.getMonth() - 11, 1);
  start.setHours(0, 0, 0, 0);
  return start;
}

function dateKey(date: Date, period: z.infer<typeof querySchema>) {
  if (period === "tahun") {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  }
  return date.toISOString().slice(0, 10);
}

function buildSeries(
  orders: Array<{ createdAt: Date; subtotalIdr: number }>,
  period: z.infer<typeof querySchema>,
  start: Date,
  now: Date
) {
  const buckets = new Map<string, number>();
  const cursor = new Date(start);
  while (cursor <= now) {
    const key = dateKey(cursor, period);
    buckets.set(key, 0);
    if (period === "tahun") cursor.setMonth(cursor.getMonth() + 1, 1);
    else cursor.setDate(cursor.getDate() + 1);
  }

  for (const order of orders) {
    const key = dateKey(order.createdAt, period);
    buckets.set(key, (buckets.get(key) ?? 0) + order.subtotalIdr);
  }

  return [...buckets].map(([key, revenueIdr]) => ({
    key,
    revenueIdr,
    label:
      period === "tahun"
        ? new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(
            new Date(`${key}-01T00:00:00.000Z`)
          )
        : new Intl.DateTimeFormat("id-ID", {
            day: "numeric",
            month: period === "minggu" ? "short" : undefined,
            timeZone: "UTC",
          }).format(new Date(`${key}T00:00:00.000Z`)),
  }));
}

export async function GET(request: Request) {
  const parsedPeriod = querySchema.safeParse(
    new URL(request.url).searchParams.get("period") ?? "bulan"
  );
  if (!parsedPeriod.success) {
    return NextResponse.json({ error: "Periode tidak valid." }, { status: 400 });
  }

  try {
    await requirePermission("report:read");
    const prisma = getPrisma();
    const now = new Date();
    const period = parsedPeriod.data;
    const start = getPeriodStart(period, now);
    const rangeWhere = { createdAt: { gte: start, lte: now } };
    const paidWhere = {
      ...rangeWhere,
      status: { in: [...PAID_STATUSES] },
    };

    const [paidOrders, statusGroups, refunds, bestSelling, inventories, pendingNotifications] =
      await Promise.all([
        prisma.order.findMany({
          where: paidWhere,
          select: { id: true, subtotalIdr: true, totalIdr: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        }),
        prisma.order.groupBy({
          by: ["status"],
          where: rangeWhere,
          _count: { _all: true },
        }),
        prisma.returnRequest.aggregate({
          where: {
            createdAt: { gte: start, lte: now },
            status: { in: ["REFUND_DIPROSES", "SELESAI"] },
          },
          _sum: { refundAmountIdr: true },
        }),
        prisma.orderItem.groupBy({
          by: ["productSlugSnapshot", "productNameSnapshot"],
          where: { order: { createdAt: rangeWhere.createdAt, status: { in: [...PAID_STATUSES] } } },
          _sum: { quantity: true },
          orderBy: { _sum: { quantity: "desc" } },
          take: 5,
        }),
        prisma.inventory.findMany({
          include: {
            variant: {
              include: {
                product: { select: { name: true, slug: true } },
                color: { select: { name: true } },
                size: { select: { euSize: true } },
              },
            },
          },
        }),
        prisma.notification.count({ where: { status: "PENDING" } }),
      ]);

    const statusCounts = Object.fromEntries(
      ORDER_STATUSES.map((status) => [
        status,
        statusGroups.find((group) => group.status === status)?._count._all ?? 0,
      ])
    );
    const refundsIdr = refunds._sum.refundAmountIdr ?? 0;
    const grossRevenueIdr = paidOrders.reduce((sum, order) => sum + order.subtotalIdr, 0);
    const transactionValueIdr = paidOrders.reduce((sum, order) => sum + order.totalIdr, 0);
    const lowStock = inventories
      .filter((inventory) => inventory.onHandQty - inventory.reservedQty <= inventory.lowStockThreshold)
      .sort(
        (a, b) =>
          a.onHandQty - a.reservedQty - (b.onHandQty - b.reservedQty)
      )
      .slice(0, 8)
      .map((inventory) => ({
        productName: inventory.variant.product.name,
        productSlug: inventory.variant.product.slug,
        color: inventory.variant.color.name,
        size: inventory.variant.size.euSize,
        available: Math.max(0, inventory.onHandQty - inventory.reservedQty),
        threshold: inventory.lowStockThreshold,
      }));

    return NextResponse.json(
      {
        period,
        from: start.toISOString(),
        to: now.toISOString(),
        grossRevenueIdr,
        netRevenueIdr: Math.max(0, grossRevenueIdr - refundsIdr),
        refundsIdr,
        transactionCount: paidOrders.length,
        averageOrderValueIdr:
          paidOrders.length > 0 ? Math.round(transactionValueIdr / paidOrders.length) : 0,
        statusCounts,
        salesSeries: buildSeries(paidOrders, period, start, now),
        bestSelling: bestSelling.map((item) => ({
          productName: item.productNameSnapshot,
          productSlug: item.productSlugSnapshot,
          quantity: item._sum.quantity ?? 0,
        })),
        lowStock,
        pendingNotifications,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal memuat ringkasan admin." }, { status: 500 });
  }
}
