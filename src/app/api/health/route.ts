import { NextResponse } from "next/server";
import { getIntegrationReadiness, getServerEnv } from "@/lib/env";

export async function GET() {
  const env = getServerEnv();
  const integrations = getIntegrationReadiness(env);

  return NextResponse.json(
    {
      status: "ok",
      service: "m1-footwear",
      stage: "tahap-1-foundation",
      workerMode: env.WORKER_MODE,
      reservationTtlMinutes: env.STOCK_RESERVATION_TTL_MINUTES,
      integrations,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
