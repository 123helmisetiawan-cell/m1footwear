import { NextResponse } from "next/server";
import { processMidtransWebhook } from "@/modules/payments/webhook-service";

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const result = await processMidtransWebhook(rawBody);
  return NextResponse.json(result.body, {
    status: result.statusCode,
    headers: { "Cache-Control": "no-store" },
  });
}
