import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requirePermission } from "@/lib/auth-guards";
import type { PermissionKey } from "@/lib/permissions";
import { assertOrderStatusTransition, type OrderStatus } from "@/modules/orders/state-machine";
import { getPrisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma-client/client";

const SECTION_PERMISSIONS: Record<string, PermissionKey> = {
  inventory: "inventory:read",
  orders: "order:read_all",
  vouchers: "voucher:manage",
  customers: "customer:read",
  reviews: "review:moderate",
  returns: "return:manage",
  support: "customer:read",
  cms: "system:configure",
  staff: "role:manage",
  settings: "system:configure",
  audit: "audit:read",
  reports: "report:read",
};

async function readJson(request: Request) {
  try {
    return await request.json() as unknown;
  } catch {
    return null;
  }
}

function jsonSnapshot(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

async function audit(
  tx: Prisma.TransactionClient,
  actor: Awaited<ReturnType<typeof requirePermission>>,
  action: string,
  entityType: string,
  entityId: string,
  before: unknown,
  after: unknown
) {
  await tx.auditLog.create({
    data: {
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.roleKey,
      action,
      entityType,
      entityId,
      before: before === null ? undefined : jsonSnapshot(before),
      after: after === null ? undefined : jsonSnapshot(after),
    },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ section: string }> }
) {
  const { section } = await params;
  const permission = SECTION_PERMISSIONS[section];
  if (!permission) {
    return NextResponse.json({ error: "Modul admin tidak ditemukan." }, { status: 404 });
  }

  try {
    await requirePermission(permission);
    const prisma = getPrisma();
    const data = await (async () => {
      switch (section) {
        case "inventory":
          return prisma.inventory.findMany({
            include: {
              variant: {
                include: {
                  product: { select: { name: true, slug: true } },
                  color: { select: { name: true } },
                  size: { select: { euSize: true } },
                  inventoryMovements: {
                    take: 3,
                    orderBy: { createdAt: "desc" },
                    select: { type: true, quantityDelta: true, reason: true, createdAt: true },
                  },
                },
              },
            },
            orderBy: { updatedAt: "desc" },
            take: 200,
          });
        case "orders":
          return prisma.order.findMany({
            include: {
              user: { select: { name: true, email: true } },
              items: { select: { productNameSnapshot: true, skuSnapshot: true, quantity: true } },
              payments: { select: { status: true, paymentType: true, grossAmountIdr: true } },
              shipment: { select: { courierCode: true, waybillNumber: true, status: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
        case "vouchers":
          return prisma.voucher.findMany({
            include: {
              category: { select: { name: true } },
              _count: { select: { redemptions: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
        case "customers":
          return prisma.user.findMany({
            where: { roleKey: "CUSTOMER", deletedAt: null },
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              banned: true,
              createdAt: true,
              _count: { select: { orders: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
        case "reviews":
          return prisma.productReview.findMany({
            include: {
              product: { select: { name: true, slug: true } },
              user: { select: { name: true, email: true } },
              moderatedBy: { select: { name: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
        case "returns":
          return prisma.returnRequest.findMany({
            include: {
              order: { select: { orderNumber: true, totalIdr: true } },
              user: { select: { name: true, email: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
        case "support":
          return prisma.supportTicket.findMany({
            orderBy: { updatedAt: "desc" },
            take: 100,
          });
        case "cms":
          return prisma.cmsContent.findMany({
            orderBy: { updatedAt: "desc" },
            take: 100,
          });
        case "staff":
          return prisma.user.findMany({
            where: { roleKey: { in: ["ADMIN", "SUPER_ADMIN"] }, deletedAt: null },
            select: {
              id: true,
              name: true,
              email: true,
              roleKey: true,
              banned: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
        case "settings":
          return prisma.storeSettings.findMany({ orderBy: { updatedAt: "desc" }, take: 1 });
        case "audit":
          return prisma.auditLog.findMany({
            select: {
              id: true,
              actorEmail: true,
              actorRole: true,
              action: true,
              entityType: true,
              entityId: true,
              before: true,
              after: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
        case "reports":
          return prisma.order.findMany({
            where: { status: { in: ["DIBAYAR", "DIPROSES", "DIKIRIM", "SELESAI"] } },
            select: {
              orderNumber: true,
              status: true,
              subtotalIdr: true,
              totalIdr: true,
              createdAt: true,
              paidAt: true,
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
      }
    })();

    return NextResponse.json({ section, items: data }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal memuat data modul admin." }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ section: string }> }
) {
  const { section } = await params;
  const permission = SECTION_PERMISSIONS[section];
  if (!permission) {
    return NextResponse.json({ error: "Modul admin tidak ditemukan." }, { status: 404 });
  }
  const body = await readJson(request);
  if (body === null) {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  try {
    const actor = await requirePermission(permission);
    const prisma = getPrisma();

    if (section === "vouchers") {
      const parsed = z.object({
        code: z.string().trim().min(3).max(40).transform((value) => value.toUpperCase()),
        name: z.string().trim().min(2).max(120),
        description: z.string().trim().max(500).nullable().optional(),
        type: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
        value: z.number().int().min(1).max(100_000_000),
        maxDiscountIdr: z.number().int().positive().nullable().optional(),
        minOrderIdr: z.number().int().min(0).default(0),
        globalQuota: z.number().int().positive().nullable().optional(),
        perUserLimit: z.number().int().positive().default(1),
        categoryId: z.string().cuid().nullable().optional(),
        startsAt: z.string().datetime(),
        endsAt: z.string().datetime(),
      }).safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data voucher tidak valid." }, { status: 400 });
      }
      if (parsed.data.type === "PERCENTAGE" && parsed.data.value > 100) {
        return NextResponse.json({ error: "Diskon persentase maksimal 100%." }, { status: 400 });
      }
      if (new Date(parsed.data.endsAt) <= new Date(parsed.data.startsAt)) {
        return NextResponse.json({ error: "Tanggal akhir harus setelah tanggal mulai." }, { status: 400 });
      }
      const voucher = await prisma.$transaction(async (tx) => {
        const created = await tx.voucher.create({
          data: {
            ...parsed.data,
            startsAt: new Date(parsed.data.startsAt),
            endsAt: new Date(parsed.data.endsAt),
          },
        });
        await audit(tx, actor, "VOUCHER_CREATE", "voucher", created.id, null, created);
        return created;
      });
      return NextResponse.json(voucher, { status: 201 });
    }

    if (section === "cms") {
      const parsed = z.object({
        key: z.string().trim().min(2).max(100).regex(/^[a-z0-9._-]+$/),
        title: z.string().trim().min(2).max(180),
        content: z.unknown(),
        status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
      }).safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data konten tidak valid." }, { status: 400 });
      }
      const content = JSON.parse(JSON.stringify(parsed.data.content)) as Prisma.InputJsonValue;
      const created = await prisma.$transaction(async (tx) => {
        const result = await tx.cmsContent.create({
          data: {
            ...parsed.data,
            content,
            publishedAt: parsed.data.status === "PUBLISHED" ? new Date() : null,
          },
        });
        await audit(tx, actor, "CMS_CONTENT_CREATE", "cms_content", result.id, null, result);
        return result;
      });
      return NextResponse.json(created, { status: 201 });
    }

    return NextResponse.json({ error: "Aksi tambah tidak tersedia untuk modul ini." }, { status: 405 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return NextResponse.json({ error: "Kode atau kunci sudah digunakan." }, { status: 409 });
    }
    return NextResponse.json({ error: "Gagal menyimpan data admin." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ section: string }> }
) {
  const { section } = await params;
  const permission = SECTION_PERMISSIONS[section];
  if (!permission) {
    return NextResponse.json({ error: "Modul admin tidak ditemukan." }, { status: 404 });
  }
  const body = await readJson(request);
  if (body === null) {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  try {
    const actor = await requirePermission(permission);
    const prisma = getPrisma();

    if (section === "inventory") {
      await requirePermission("inventory:adjust");
      const parsed = z.object({
        variantId: z.string().cuid(),
        quantityDelta: z.number().int().min(-100_000).max(100_000).refine((value) => value !== 0),
        reason: z.string().trim().min(4).max(300),
        lowStockThreshold: z.number().int().min(0).max(100_000).optional(),
      }).safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data penyesuaian stok tidak valid." }, { status: 400 });
      }
      const result = await prisma.$transaction(async (tx) => {
        const current = await tx.inventory.findUnique({
          where: { variantId: parsed.data.variantId },
        });
        if (!current) return null;
        const nextOnHand = current.onHandQty + parsed.data.quantityDelta;
        if (nextOnHand < current.reservedQty) {
          throw new Error("STOCK_BELOW_RESERVED");
        }
        const changed = await tx.inventory.updateMany({
          where: { id: current.id, version: current.version },
          data: {
            onHandQty: nextOnHand,
            version: { increment: 1 },
            ...(parsed.data.lowStockThreshold === undefined
              ? {}
              : { lowStockThreshold: parsed.data.lowStockThreshold }),
          },
        });
        if (changed.count !== 1) throw new Error("STOCK_CONFLICT");
        await tx.inventoryMovement.create({
          data: {
            variantId: parsed.data.variantId,
            type: parsed.data.quantityDelta > 0 ? "RESTOCK" : "ADJUSTMENT",
            quantityDelta: parsed.data.quantityDelta,
            balanceAfter: nextOnHand,
            reason: parsed.data.reason,
            actorId: actor.userId,
          },
        });
        await audit(tx, actor, "INVENTORY_ADJUST", "product_variant", parsed.data.variantId, current, {
          onHandQty: nextOnHand,
          quantityDelta: parsed.data.quantityDelta,
          reason: parsed.data.reason,
        });
        return { onHandQty: nextOnHand, reservedQty: current.reservedQty };
      });
      if (!result) return NextResponse.json({ error: "Varian stok tidak ditemukan." }, { status: 404 });
      return NextResponse.json(result);
    }

    if (section === "orders") {
      await requirePermission("order:update_status");
      const parsed = z.object({
        orderNumber: z.string().min(1),
        nextStatus: z.enum(["DIPROSES", "DIKIRIM", "SELESAI"]),
        reason: z.string().trim().min(4).max(300),
      }).safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Perubahan pesanan tidak valid." }, { status: 400 });
      }
      const updated = await prisma.$transaction(async (tx) => {
        const current = await tx.order.findUnique({
          where: { orderNumber: parsed.data.orderNumber },
          include: { shipment: true },
        });
        if (!current) return null;
        assertOrderStatusTransition(current.status as OrderStatus, parsed.data.nextStatus, "ADMIN");
        if (parsed.data.nextStatus === "DIPROSES" && current.status !== "DIBAYAR") {
          throw new Error("ORDER_STATE_CONFLICT");
        }
        if (parsed.data.nextStatus === "DIKIRIM") {
          if (current.status !== "DIPROSES" || !current.shipment?.waybillNumber) {
            throw new Error("SHIPMENT_REQUIRED");
          }
        }
        const changed = await tx.order.updateMany({
          where: { id: current.id, status: current.status },
          data: {
            status: parsed.data.nextStatus,
            ...(parsed.data.nextStatus === "SELESAI" ? { completedAt: new Date() } : {}),
          },
        });
        if (changed.count !== 1) throw new Error("ORDER_STATE_CONFLICT");
        await tx.orderStatusHistory.create({
          data: {
            orderId: current.id,
            fromStatus: current.status,
            toStatus: parsed.data.nextStatus,
            reason: parsed.data.reason,
            source: "ADMIN",
            actorId: actor.userId,
          },
        });
        await audit(tx, actor, "ORDER_STATUS_UPDATE", "order", current.id, current.status, parsed.data);
        return { orderNumber: current.orderNumber, status: parsed.data.nextStatus };
      });
      if (!updated) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
      return NextResponse.json(updated);
    }

    if (section === "vouchers") {
      await requirePermission("voucher:manage");
      const parsed = z.object({
        id: z.string().cuid(),
        isActive: z.boolean().optional(),
        name: z.string().trim().min(2).max(120).optional(),
        description: z.string().trim().max(500).nullable().optional(),
        value: z.number().int().min(1).max(100_000_000).optional(),
        minOrderIdr: z.number().int().min(0).optional(),
        globalQuota: z.number().int().positive().nullable().optional(),
        perUserLimit: z.number().int().positive().optional(),
        startsAt: z.string().datetime().optional(),
        endsAt: z.string().datetime().optional(),
      }).safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data voucher tidak valid." }, { status: 400 });
      }
      const { id, ...fields } = parsed.data;
      const before = await prisma.voucher.findUnique({ where: { id } });
      if (!before) return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
      const updated = await prisma.$transaction(async (tx) => {
        const voucher = await tx.voucher.update({
          where: { id },
          data: {
            ...fields,
            ...(fields.startsAt ? { startsAt: new Date(fields.startsAt) } : {}),
            ...(fields.endsAt ? { endsAt: new Date(fields.endsAt) } : {}),
          },
        });
        await audit(tx, actor, "VOUCHER_UPDATE", "voucher", id, before, voucher);
        return voucher;
      });
      return NextResponse.json(updated);
    }

    if (section === "customers") {
      await requirePermission("customer:manage");
      const parsed = z.object({ id: z.string().min(1), banned: z.boolean() }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Data status pelanggan tidak valid." }, { status: 400 });
      const before = await prisma.user.findFirst({
        where: { id: parsed.data.id, roleKey: "CUSTOMER" },
        select: { id: true, name: true, email: true, banned: true },
      });
      if (!before) return NextResponse.json({ error: "Pelanggan tidak ditemukan." }, { status: 404 });
      const updated = await prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: before.id },
          data: { banned: parsed.data.banned, bannedReason: parsed.data.banned ? "Dibatasi melalui admin" : null },
          select: { id: true, name: true, email: true, banned: true },
        });
        await audit(tx, actor, "CUSTOMER_ACCESS_UPDATE", "user", user.id, before, user);
        return user;
      });
      return NextResponse.json(updated);
    }

    if (section === "reviews") {
      await requirePermission("review:moderate");
      const parsed = z.object({
        id: z.string().cuid(),
        status: z.enum(["APPROVED", "REJECTED"]),
      }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Status moderasi tidak valid." }, { status: 400 });
      const before = await prisma.productReview.findUnique({ where: { id: parsed.data.id } });
      if (!before) return NextResponse.json({ error: "Review tidak ditemukan." }, { status: 404 });
      const updated = await prisma.$transaction(async (tx) => {
        const review = await tx.productReview.update({
          where: { id: before.id },
          data: { status: parsed.data.status, moderatedById: actor.userId, moderatedAt: new Date() },
        });
        await audit(tx, actor, "REVIEW_MODERATE", "product_review", review.id, before, review);
        return review;
      });
      return NextResponse.json(updated);
    }

    if (section === "returns") {
      const parsed = z.object({
        id: z.string().cuid(),
        status: z.enum(["DISETUJUI", "DITOLAK", "BARANG_DITERIMA", "REFUND_DIPROSES", "SELESAI"]),
        adminNote: z.string().trim().max(2000).nullable().optional(),
      }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Perubahan retur tidak valid." }, { status: 400 });
      const before = await prisma.returnRequest.findUnique({ where: { id: parsed.data.id } });
      if (!before) return NextResponse.json({ error: "Permintaan retur tidak ditemukan." }, { status: 404 });
      if (parsed.data.status === "REFUND_DIPROSES" || parsed.data.status === "SELESAI") {
        return NextResponse.json({ error: "Pemrosesan refund harus dilakukan melalui provider pembayaran." }, { status: 409 });
      }
      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.returnRequest.update({
          where: { id: before.id },
          data: { status: parsed.data.status, adminNote: parsed.data.adminNote, resolvedById: actor.userId, resolvedAt: new Date() },
        });
        await audit(tx, actor, "RETURN_REVIEW", "return_request", result.id, before, result);
        return result;
      });
      return NextResponse.json(updated);
    }

    if (section === "support") {
      await requirePermission("customer:manage");
      const parsed = z.object({
        id: z.string().cuid(),
        status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
        priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
        reply: z.string().trim().min(2).max(5000).optional(),
      }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Perubahan tiket tidak valid." }, { status: 400 });
      const ticket = await prisma.supportTicket.findUnique({ where: { id: parsed.data.id } });
      if (!ticket) return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
      if (parsed.data.status || parsed.data.priority) {
        await prisma.supportTicket.update({
          where: { id: ticket.id },
          data: {
            ...(parsed.data.status ? { status: parsed.data.status } : {}),
            ...(parsed.data.priority ? { priority: parsed.data.priority } : {}),
            assigneeId: actor.userId,
          },
        });
      }
      if (parsed.data.reply) {
        await prisma.supportTicketMessage.create({
          data: {
            ticketId: ticket.id,
            senderId: actor.userId,
            senderName: actor.name,
            senderEmail: actor.email,
            body: parsed.data.reply,
            isStaff: true,
          },
        });
      }
      return NextResponse.json({ updated: true });
    }

    if (section === "cms") {
      const parsed = z.object({
        id: z.string().cuid(),
        title: z.string().trim().min(2).max(180).optional(),
        content: z.unknown().optional(),
        status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
      }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Perubahan konten tidak valid." }, { status: 400 });
      const before = await prisma.cmsContent.findUnique({ where: { id: parsed.data.id } });
      if (!before) return NextResponse.json({ error: "Konten tidak ditemukan." }, { status: 404 });
      const { id, content, status, ...fields } = parsed.data;
      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.cmsContent.update({
          where: { id },
          data: {
            ...fields,
            ...(content === undefined ? {} : { content: jsonSnapshot(content) }),
            ...(status === undefined ? {} : {
              status,
              publishedAt: status === "PUBLISHED" ? new Date() : null,
            }),
          },
        });
        await audit(tx, actor, "CMS_CONTENT_UPDATE", "cms_content", id, before, result);
        return result;
      });
      return NextResponse.json(updated);
    }

    if (section === "staff") {
      await requirePermission("role:manage");
      const parsed = z.object({
        id: z.string().min(1),
        roleKey: z.enum(["ADMIN", "SUPER_ADMIN"]).optional(),
        banned: z.boolean().optional(),
      }).refine((value) => value.roleKey !== undefined || value.banned !== undefined).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Perubahan staf tidak valid." }, { status: 400 });
      const before = await prisma.user.findFirst({
        where: { id: parsed.data.id, roleKey: { in: ["ADMIN", "SUPER_ADMIN"] } },
        select: { id: true, name: true, email: true, roleKey: true, banned: true },
      });
      if (!before) return NextResponse.json({ error: "Staf tidak ditemukan." }, { status: 404 });
      if (before.roleKey === "SUPER_ADMIN" && actor.roleKey !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Admin tidak dapat mengubah akun Super Admin." }, { status: 403 });
      }
      const updated = await prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: before.id },
          data: {
            ...(parsed.data.roleKey ? { roleKey: parsed.data.roleKey } : {}),
            ...(parsed.data.banned === undefined ? {} : { banned: parsed.data.banned }),
          },
          select: { id: true, name: true, email: true, roleKey: true, banned: true },
        });
        if (parsed.data.banned) {
          await tx.session.deleteMany({ where: { userId: user.id } });
        }
        await audit(tx, actor, "STAFF_ACCESS_UPDATE", "user", user.id, before, user);
        return user;
      });
      return NextResponse.json(updated);
    }

    if (section === "settings") {
      const parsed = z.object({
        storeName: z.string().trim().min(2).max(160).optional(),
        logoUrl: z.string().url().nullable().optional(),
        faviconUrl: z.string().url().nullable().optional(),
        businessAddress: z.string().trim().max(1000).nullable().optional(),
        contactPhone: z.string().trim().max(40).nullable().optional(),
        contactEmail: z.string().email().nullable().optional(),
        socialLinks: z.record(z.string(), z.string().url()).optional(),
        currency: z.string().trim().length(3).optional(),
        timezone: z.string().trim().min(3).max(80).optional(),
        shippingPolicy: z.string().trim().max(5000).nullable().optional(),
        returnPolicy: z.string().trim().max(5000).nullable().optional(),
        taxEnabled: z.boolean().optional(),
        taxRatePercent: z.number().int().min(0).max(100).optional(),
        seoTitle: z.string().trim().max(160).nullable().optional(),
        seoDescription: z.string().trim().max(300).nullable().optional(),
      }).refine((value) => Object.keys(value).length > 0).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Data pengaturan tidak valid." }, { status: 400 });
      const before = await prisma.storeSettings.findFirst();
      const updated = await prisma.$transaction(async (tx) => {
        const settings = before
          ? await tx.storeSettings.update({
              where: { id: before.id },
              data: { ...parsed.data, updatedById: actor.userId },
            })
          : await tx.storeSettings.create({
              data: {
                storeName: "M1 Footwear",
                currency: "IDR",
                timezone: "Asia/Jakarta",
                ...parsed.data,
                updatedById: actor.userId,
              },
            });
        await audit(tx, actor, "STORE_SETTINGS_UPDATE", "store_settings", settings.id, before, settings);
        return settings;
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Aksi ubah tidak tersedia untuk modul ini." }, { status: 405 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof Error) {
      if (error.message === "STOCK_BELOW_RESERVED") {
        return NextResponse.json({ error: "Stok tidak dapat lebih rendah dari jumlah yang direservasi." }, { status: 409 });
      }
      if (error.message === "STOCK_CONFLICT" || error.message === "ORDER_STATE_CONFLICT") {
        return NextResponse.json({ error: "Data berubah oleh proses lain. Muat ulang lalu coba lagi." }, { status: 409 });
      }
      if (error.message === "SHIPMENT_REQUIRED") {
        return NextResponse.json({ error: "Tambahkan nomor resi sebelum mengubah status menjadi dikirim." }, { status: 409 });
      }
    }
    return NextResponse.json({ error: "Gagal memperbarui data admin." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ section: string }> }
) {
  const { section } = await params;
  if (section !== "vouchers" && section !== "cms") {
    return NextResponse.json({ error: "Hapus tidak tersedia untuk modul ini." }, { status: 405 });
  }
  const body = await readJson(request);
  const parsed = z.object({ id: z.string().cuid() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "ID data tidak valid." }, { status: 400 });

  try {
    const actor = await requirePermission(
      section === "vouchers" ? "voucher:manage" : "system:configure"
    );
    const prisma = getPrisma();
    if (section === "vouchers") {
      const voucher = await prisma.voucher.findUnique({
        where: { id: parsed.data.id },
        include: { _count: { select: { redemptions: true } } },
      });
      if (!voucher) return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
      if (voucher._count.redemptions > 0) {
        return NextResponse.json({ error: "Voucher yang pernah digunakan tidak dapat dihapus. Nonaktifkan saja." }, { status: 409 });
      }
      await prisma.$transaction(async (tx) => {
        await tx.voucher.delete({ where: { id: voucher.id } });
        await audit(tx, actor, "VOUCHER_DELETE", "voucher", voucher.id, voucher, null);
      });
      return NextResponse.json({ deleted: true });
    }

    const content = await prisma.cmsContent.findUnique({ where: { id: parsed.data.id } });
    if (!content) return NextResponse.json({ error: "Konten tidak ditemukan." }, { status: 404 });
    await prisma.$transaction(async (tx) => {
      await tx.cmsContent.delete({ where: { id: content.id } });
      await audit(tx, actor, "CMS_CONTENT_DELETE", "cms_content", content.id, content, null);
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Gagal menghapus data admin." }, { status: 500 });
  }
}
