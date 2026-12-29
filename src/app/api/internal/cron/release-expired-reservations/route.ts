import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { verifyCronAuthorization } from "@/lib/security";
import { runReleaseExpiredReservationsJob } from "@/lib/worker/jobs";

export async function POST(request: Request) {
  const env = getServerEnv();
  const authorized = verifyCronAuthorization(
    request.headers.get("authorization"),
    env.CRON_SECRET
  );

  if (!authorized) {
    return NextResponse.json(
      { error: "Akses ditolak.", code: "UNAUTHORIZED_CRON" },
      { status: 401 }
    );
  }

  const result = await runReleaseExpiredReservationsJob("VERCEL_CRON");
  return NextResponse.json(result, {
    status: result.status === "SUCCEEDED" ? 200 : 500,
    headers: { "Cache-Control": "no-store" },
  });
}

// Vercel Cron mengirim GET request; verifikasi Authorization header tetap wajib.
export async function GET(request: Request) {
  return POST(request);
}
