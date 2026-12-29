import { canAccessOrderResource } from "@/lib/permissions";
import { getServerEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { hashOpaqueToken, timingSafeEqualString } from "@/lib/security";

export const ORDER_STATUS_LABELS: Record<string, string> = {
  MENUNGGU_PEMBAYARAN: "Menunggu Pembayaran",
  DIBAYAR: "Dibayar",
  DIPROSES: "Diproses",
  DIKIRIM: "Dikirim",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
  KEDALUWARSA: "Kedaluwarsa",
};

/**
 * Validasi token akses pesanan tamu secara timing-safe terhadap hash di DB.
 */
export function verifyGuestOrderToken(
  rawToken: string | null | undefined,
  storedHash: string | null | undefined,
  expiresAt: Date | null | undefined
): boolean {
  if (!rawToken || !storedHash) return false;
  if (expiresAt && Date.now() > expiresAt.getTime()) return false;

  const env = getServerEnv();
  const secret = env.TOKEN_HASH_SECRET ?? env.BETTER_AUTH_SECRET ?? "";
  if (secret.length < 16) return false;

  const candidateHash = hashOpaqueToken(rawToken, secret);
  return timingSafeEqualString(candidateHash, storedHash);
}

/**
 * Aturan kelayakan retur/refund dan review terverifikasi.
 */
export function canSubmitReturnRequest(orderStatus: string): boolean {
  return orderStatus === "SELESAI" || orderStatus === "DIKIRIM";
}

export function canSubmitVerifiedReview(input: {
  orderStatus: string;
  orderUserId: string | null;
  actorUserId: string | null;
  alreadyReviewed: boolean;
}): boolean {
  if (input.orderStatus !== "SELESAI") return false;
  if (!input.actorUserId || input.orderUserId !== input.actorUserId) return false;
  if (input.alreadyReviewed) return false;
  return true;
}

export async function getAuthorizedOrderDetail(input: {
  orderNumber: string;
  actorUserId?: string | null;
  actorRole?: string | null;
  guestToken?: string | null;
}) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({
    where: { orderNumber: input.orderNumber },
    include: {
      items: {
        include: {
          review: { select: { id: true, rating: true, status: true } },
          variant: { select: { productId: true } },
        },
      },
      statusHistory: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
      shipment: true,
      returnRequests: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) return { found: false as const, authorized: false as const };

  const validGuestToken = verifyGuestOrderToken(
    input.guestToken,
    order.guestAccessTokenHash,
    order.guestAccessTokenExpiresAt
  );

  const authorized = canAccessOrderResource({
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    orderUserId: order.userId,
    validGuestToken,
  });

  if (!authorized) return { found: true as const, authorized: false as const };

  return {
    found: true as const,
    authorized: true as const,
    order,
    isGuestView: validGuestToken && !input.actorUserId,
  };
}
