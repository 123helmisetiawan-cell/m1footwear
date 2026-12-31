import { z } from "zod";
import { getIntegrationReadiness, getServerEnv } from "@/lib/env";

export class ShippingServiceError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(message: string, code: string, statusCode = 503) {
    super(message);
    this.name = "ShippingServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ShippingRateQuote {
  provider: "BITESHIP";
  courierCode: string;
  courierName: string;
  courierService: string;
  courierServiceName: string;
  costIdr: number;
  estimatedDeliveryText: string;
  minDays: number | null;
  maxDays: number | null;
}

const biteshipPricingItemSchema = z.object({
  courier_code: z.string(),
  courier_name: z.string(),
  courier_service_code: z.string(),
  courier_service_name: z.string(),
  duration: z.string().optional(),
  shipment_duration_range: z.string().optional(),
  price: z.number(),
});

const biteshipRatesResponseSchema = z.object({
  success: z.boolean().optional(),
  pricing: z.array(biteshipPricingItemSchema).default([]),
});

function parseDurationRange(durationText: string | undefined): {
  minDays: number | null;
  maxDays: number | null;
} {
  if (!durationText) return { minDays: null, maxDays: null };
  const matches = durationText.match(/\d+/g);
  if (!matches || matches.length === 0) return { minDays: null, maxDays: null };
  const minDays = Number(matches[0]);
  const maxDays = matches[1] ? Number(matches[1]) : minDays;
  return {
    minDays: Number.isFinite(minDays) ? minDays : null,
    maxDays: Number.isFinite(maxDays) ? maxDays : null,
  };
}

/**
 * Mengambil tarif pengiriman aktual dari API resmi Biteship.
 * Tidak pernah mengarang tarif atau estimasi pengiriman ketika API key belum tersedia.
 */
export async function fetchBiteshipRates(input: {
  destinationPostalCode: string;
  weightGrams: number;
  itemValueIdr?: number;
  couriers?: string;
}): Promise<ShippingRateQuote[]> {
  const env = getServerEnv();
  if (!getIntegrationReadiness(env).biteship) {
    throw new ShippingServiceError(
      "Website ini dibuat untuk keperluan tugas dan belum terhubung ke layanan kurir asli, sehingga ongkos kirim belum bisa dihitung.",
      "BITESHIP_NOT_CONFIGURED",
      503
    );
  }

  const response = await fetch("https://api.biteship.com/v1/rates/couriers", {
    method: "POST",
    headers: {
      Authorization: env.BITESHIP_API_KEY!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      origin_postal_code: Number(env.BITESHIP_ORIGIN_POSTAL_CODE),
      destination_postal_code: Number(input.destinationPostalCode),
      couriers: input.couriers ?? "jne,sicepat,jnt,anteraja",
      items: [
        {
          name: "M1 Footwear Order",
          description: "Sepatu M1 Footwear",
          value: input.itemValueIdr ?? 350000,
          quantity: 1,
          weight: Math.max(100, Math.round(input.weightGrams)),
        },
      ],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new ShippingServiceError(
      `Biteship mengembalikan status HTTP ${response.status}.`,
      "BITESHIP_HTTP_ERROR",
      502
    );
  }

  const json: unknown = await response.json();
  const parsed = biteshipRatesResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new ShippingServiceError(
      "Respons tarif Biteship tidak sesuai skema yang diharapkan.",
      "BITESHIP_INVALID_RESPONSE",
      502
    );
  }

  return parsed.data.pricing
    .map((item) => {
      const text = item.duration ?? item.shipment_duration_range ?? "";
      const { minDays, maxDays } = parseDurationRange(text);
      return {
        provider: "BITESHIP" as const,
        courierCode: item.courier_code,
        courierName: item.courier_name,
        courierService: item.courier_service_code,
        courierServiceName: item.courier_service_name,
        costIdr: Math.max(0, Math.round(item.price)),
        estimatedDeliveryText: text || "Sesuai konfirmasi kurir",
        minDays,
        maxDays,
      };
    })
    .sort((a, b) => a.costIdr - b.costIdr);
}

const biteshipTrackingSchema = z.object({
  waybill_id: z.string().optional(),
  status: z.string().optional(),
  courier: z
    .object({
      company: z.string().optional(),
    })
    .optional(),
  history: z
    .array(
      z.object({
        note: z.string(),
        updated_at: z.string(),
        status: z.string().optional(),
      })
    )
    .default([]),
});

export type BiteshipTrackingResult = z.infer<typeof biteshipTrackingSchema>;

export async function fetchBiteshipTracking(input: {
  waybillNumber: string;
  courierCode: string;
}): Promise<BiteshipTrackingResult> {
  const env = getServerEnv();
  if (!env.BITESHIP_API_KEY) {
    throw new ShippingServiceError(
      "BITESHIP_API_KEY belum dikonfigurasi.",
      "BITESHIP_NOT_CONFIGURED",
      503
    );
  }

  const url = `https://api.biteship.com/v1/trackings/${encodeURIComponent(
    input.waybillNumber
  )}/couriers/${encodeURIComponent(input.courierCode)}`;

  const res = await fetch(url, {
    headers: { Authorization: env.BITESHIP_API_KEY },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new ShippingServiceError(
      `Gagal mengambil pelacakan resi dari Biteship (HTTP ${res.status}).`,
      "BITESHIP_TRACKING_ERROR",
      502
    );
  }

  return biteshipTrackingSchema.parse(await res.json());
}
