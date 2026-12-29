import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { getIntegrationReadiness } from "@/lib/env";

function missingConfigResponse() {
  return NextResponse.json(
    {
      error: "Konfigurasi autentikasi belum lengkap.",
      code: "AUTH_NOT_CONFIGURED",
    },
    { status: 503 }
  );
}

export async function GET(request: Request) {
  if (!getIntegrationReadiness().auth) {
    return missingConfigResponse();
  }
  const handler = toNextJsHandler(getAuth());
  return handler.GET(request);
}

export async function POST(request: Request) {
  if (!getIntegrationReadiness().auth) {
    return missingConfigResponse();
  }
  const handler = toNextJsHandler(getAuth());
  return handler.POST(request);
}
