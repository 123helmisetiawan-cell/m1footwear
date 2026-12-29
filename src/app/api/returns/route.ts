import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedActor } from "@/lib/auth-guards";
import { getIntegrationReadiness } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import {
  canSubmitReturnRequest,
  getAuthorizedOrderDetail,
} from "@/modules/orders/queries";

const returnSchema = z.object({
  orderNumber: z.string().trim().min(3),
  guestToken: z.string().trim().optional(),
  type: z.enum(["RETURN", "EXCHANGE", "REFUND"]),
  reason: z.string().trim().min(4, "Alasan retur wajib diisi.").max(120),
  description: z.string().trim().min(10, "Jelaskan kendala minimal 10 karakter.").max(1000),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = returnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input retur tidak valid." },
      { status: 400 }
    );
  }

  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      { error: "DATABASE_URL belum dikonfigurasi.", code: "DATABASE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const actor = await getAuthenticatedActor().catch(() => null);
  const authCheck = await getAuthorizedOrderDetail({
    orderNumber: parsed.data.orderNumber,
    actorUserId: actor?.userId ?? null,
    actorRole: actor?.roleKey ?? null,
    guestToken: parsed.data.guestToken ?? null,
  });

  if (!authCheck.found) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (!authCheck.authorized) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: actor ? 403 : 401 });
  }

  if (!canSubmitReturnRequest(authCheck.order.status)) {
    return NextResponse.json(
      { error: "Pengajuan retur/refund hanya tersedia untuk pesanan Dikirim atau Selesai." },
      { status: 409 }
    );
  }

  const returnNumber = `RET-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const created = await getPrisma().returnRequest.create({
    data: {
      returnNumber,
      orderId: authCheck.order.id,
      userId: actor?.userId ?? null,
      guestEmail: authCheck.order.guestEmail,
      type: parsed.data.type,
      reason: parsed.data.reason,
      description: parsed.data.description,
      evidenceUrls: [],
      status: "DIAJUKAN",
    },
    select: {
      id: true,
      returnNumber: true,
      status: true,
    },
  });

  return NextResponse.json({ returnRequest: created }, { status: 201 });
}
