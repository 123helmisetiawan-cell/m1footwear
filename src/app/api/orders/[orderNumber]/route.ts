import { NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth-guards";
import { getIntegrationReadiness } from "@/lib/env";
import { getAuthorizedOrderDetail } from "@/modules/orders/queries";
import { fetchBiteshipTracking } from "@/modules/shipping/biteship";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const { searchParams } = new URL(request.url);
  const guestToken = searchParams.get("token");

  if (!getIntegrationReadiness().database) {
    return NextResponse.json(
      { error: "DATABASE_URL belum dikonfigurasi.", code: "DATABASE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const actor = await getAuthenticatedActor().catch(() => null);
  const result = await getAuthorizedOrderDetail({
    orderNumber,
    actorUserId: actor?.userId ?? null,
    actorRole: actor?.roleKey ?? null,
    guestToken,
  });

  if (!result.found) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan.", code: "ORDER_NOT_FOUND" },
      { status: 404 }
    );
  }

  if (!result.authorized) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengakses pesanan ini.", code: "FORBIDDEN" },
      { status: actor ? 403 : 401 }
    );
  }

  let liveTracking = null;
  if (
    result.order.shipment?.waybillNumber &&
    result.order.shipment?.courierCode &&
    getIntegrationReadiness().biteship
  ) {
    try {
      liveTracking = await fetchBiteshipTracking({
        waybillNumber: result.order.shipment.waybillNumber,
        courierCode: result.order.shipment.courierCode,
      });
    } catch {
      liveTracking = null;
    }
  }

  return NextResponse.json(
    {
      order: {
        ...result.order,
        guestAccessTokenHash: undefined,
      },
      isGuestView: result.isGuestView,
      liveTracking,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
