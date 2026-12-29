import crypto from "node:crypto";
import { z } from "zod";
import { getIntegrationReadiness, getServerEnv } from "@/lib/env";
import { timingSafeEqualString } from "@/lib/security";

export class MidtransServiceError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(message: string, code: string, statusCode = 503) {
    super(message);
    this.name = "MidtransServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export const midtransWebhookPayloadSchema = z.object({
  order_id: z.string().min(1),
  status_code: z.string().min(1),
  gross_amount: z.string().min(1),
  signature_key: z.string().min(1),
  transaction_status: z.string().min(1),
  fraud_status: z.string().optional(),
  transaction_id: z.string().optional(),
  payment_type: z.string().optional(),
  transaction_time: z.string().optional(),
  settlement_time: z.string().optional(),
});

export type MidtransWebhookPayload = z.infer<typeof midtransWebhookPayloadSchema>;

/**
 * Menghitung signature SHA-512 resmi Midtrans:
 * SHA512(order_id + status_code + gross_amount + server_key)
 */
export function computeMidtransSignature(input: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey: string;
}): string {
  const raw = `${input.orderId}${input.statusCode}${input.grossAmount}${input.serverKey}`;
  return crypto.createHash("sha512").update(raw, "utf8").digest("hex");
}

/**
 * Memverifikasi signature webhook Midtrans secara timing-safe.
 */
export function verifyMidtransSignature(
  payload: Pick<
    MidtransWebhookPayload,
    "order_id" | "status_code" | "gross_amount" | "signature_key"
  >,
  serverKey: string
): boolean {
  if (!serverKey) return false;
  const expected = computeMidtransSignature({
    orderId: payload.order_id,
    statusCode: payload.status_code,
    grossAmount: payload.gross_amount,
    serverKey,
  });
  return timingSafeEqualString(expected, payload.signature_key.toLowerCase());
}

/**
 * Kunci idempotensi webhook agar event duplikat dicatat namun tidak diproses dua kali.
 */
export function buildMidtransIdempotencyKey(
  payload: Pick<
    MidtransWebhookPayload,
    "order_id" | "transaction_id" | "transaction_status" | "status_code"
  >
): string {
  const txId = payload.transaction_id ?? "no-tx";
  return `midtrans:${payload.order_id}:${txId}:${payload.transaction_status}:${payload.status_code}`;
}

export type InternalPaymentStatus =
  | "PENDING"
  | "SETTLEMENT"
  | "CAPTURE"
  | "DENY"
  | "CANCEL"
  | "EXPIRE"
  | "REFUND"
  | "PARTIAL_REFUND";

export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string
): InternalPaymentStatus {
  const status = transactionStatus.toLowerCase();
  if (status === "capture") {
    return fraudStatus === "challenge" ? "PENDING" : "CAPTURE";
  }
  switch (status) {
    case "settlement":
      return "SETTLEMENT";
    case "deny":
      return "DENY";
    case "cancel":
      return "CANCEL";
    case "expire":
      return "EXPIRE";
    case "refund":
      return "REFUND";
    case "partial_refund":
      return "PARTIAL_REFUND";
    case "pending":
    default:
      return "PENDING";
  }
}

export function isMidtransPaidStatus(mapped: InternalPaymentStatus): boolean {
  return mapped === "SETTLEMENT" || mapped === "CAPTURE";
}

export async function createMidtransSnapTransaction(input: {
  orderNumber: string;
  grossAmountIdr: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  expiryMinutes: number;
}): Promise<{ token: string; redirectUrl: string }> {
  const env = getServerEnv();
  if (!getIntegrationReadiness(env).midtrans) {
    throw new MidtransServiceError(
      "Midtrans Sandbox belum dikonfigurasi (MIDTRANS_SERVER_KEY / MIDTRANS_CLIENT_KEY).",
      "MIDTRANS_NOT_CONFIGURED",
      503
    );
  }

  const endpoint = env.MIDTRANS_IS_PRODUCTION
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";

  const authHeader = `Basic ${Buffer.from(`${env.MIDTRANS_SERVER_KEY!}:`).toString("base64")}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: input.orderNumber,
        gross_amount: Math.round(input.grossAmountIdr),
      },
      customer_details: {
        first_name: input.customerName,
        email: input.customerEmail,
        phone: input.customerPhone,
      },
      expiry: {
        unit: "minute",
        duration: input.expiryMinutes,
      },
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new MidtransServiceError(
      `Midtrans Snap mengembalikan HTTP ${response.status}.`,
      "MIDTRANS_SNAP_ERROR",
      502
    );
  }

  const data = (await response.json()) as { token?: string; redirect_url?: string };
  if (!data.token || !data.redirect_url) {
    throw new MidtransServiceError(
      "Respons Midtrans Snap tidak berisi token atau redirect_url.",
      "MIDTRANS_INVALID_RESPONSE",
      502
    );
  }

  return { token: data.token, redirectUrl: data.redirect_url };
}
