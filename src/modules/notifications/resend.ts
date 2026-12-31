import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface EmailSendResult {
  sent: boolean;
  providerId?: string;
  skipped?: boolean;
  reason?: string;
}

/**
 * Adapter pengiriman email transaksional melalui Resend API.
 * Tidak pernah mengklaim email terkirim bila RESEND_API_KEY belum dikonfigurasi.
 */
export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const env = getServerEnv();
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    const missing = [
      ...(!env.RESEND_API_KEY ? ["RESEND_API_KEY"] : []),
      ...(!env.EMAIL_FROM ? ["EMAIL_FROM"] : []),
    ];
    logger.warn("Pengiriman email dilewati karena konfigurasi Resend belum lengkap.", {
      subject: input.subject,
      missing,
    });
    return {
      sent: false,
      skipped: true,
      reason: `Konfigurasi belum lengkap: ${missing.join(", ")}.`,
    };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const bodyText = await response.text();
    logger.error("Resend mengembalikan error.", {
      status: response.status,
      body: bodyText.slice(0, 200),
    });
    return {
      sent: false,
      reason: `Resend HTTP ${response.status}`,
    };
  }

  const data = (await response.json()) as { id?: string };
  return { sent: true, providerId: data.id };
}

export function buildGuestTrackingEmail(input: {
  orderNumber: string;
  trackingUrl: string;
  recipientName: string;
}) {
  const safeName = escapeHtml(input.recipientName);
  const safeOrder = escapeHtml(input.orderNumber);
  const safeUrl = escapeHtml(input.trackingUrl);

  return {
    subject: `Pesanan M1 Footwear ${input.orderNumber} — Tautan Pelacakan`,
    text: `Halo ${input.recipientName},\n\nPesanan Anda ${input.orderNumber} telah dibuat.\nLacak status pesanan Anda melalui tautan aman berikut:\n${input.trackingUrl}\n\nJangan bagikan tautan ini kepada pihak lain.`,
    html: `<div style="font-family:sans-serif;background:#F4F1EA;color:#151515;padding:32px;">
      <h1 style="font-family:Georgia,serif;font-weight:500;">M1 Footwear</h1>
      <p>Halo ${safeName},</p>
      <p>Pesanan Anda <strong>${safeOrder}</strong> telah tercatat. Reservasi stok berlaku selama 30 menit sesuai batas waktu pembayaran Midtrans.</p>
      <p><a href="${safeUrl}" style="display:inline-block;background:#151515;color:#F4F1EA;padding:12px 24px;text-decoration:none;">Lacak Pesanan</a></p>
      <p style="font-size:12px;color:#524E48;">Simpan tautan ini baik-baik dan jangan bagikan kepada pihak lain.</p>
    </div>`,
  };
}

export function buildOrderStatusEmail(input: {
  orderNumber: string;
  newStatusLabel: string;
  recipientName: string;
  detailUrl: string;
}) {
  const safeName = escapeHtml(input.recipientName);
  const safeOrder = escapeHtml(input.orderNumber);
  const safeStatus = escapeHtml(input.newStatusLabel);
  const safeUrl = escapeHtml(input.detailUrl);

  return {
    subject: `Pembaruan Status ${input.orderNumber}: ${input.newStatusLabel}`,
    text: `Halo ${input.recipientName},\n\nStatus pesanan ${input.orderNumber} kini: ${input.newStatusLabel}.\nLihat detail: ${input.detailUrl}`,
    html: `<div style="font-family:sans-serif;background:#F4F1EA;color:#151515;padding:32px;">
      <h1 style="font-family:Georgia,serif;font-weight:500;">M1 Footwear</h1>
      <p>Halo ${safeName},</p>
      <p>Status pesanan <strong>${safeOrder}</strong> telah diperbarui menjadi <strong>${safeStatus}</strong>.</p>
      <p><a href="${safeUrl}" style="display:inline-block;background:#6E262C;color:#F4F1EA;padding:12px 24px;text-decoration:none;">Lihat Detail Pesanan</a></p>
    </div>`,
  };
}

export function buildPasswordResetEmail(input: {
  recipientName: string;
  resetUrl: string;
}) {
  const safeName = escapeHtml(input.recipientName);
  const safeUrl = escapeHtml(input.resetUrl);

  return {
    subject: "Atur Ulang Kata Sandi Akun M1 Footwear",
    text: `Halo ${input.recipientName},\n\nKami menerima permintaan pengaturan ulang kata sandi.\nBuka tautan berikut:\n${input.resetUrl}\n\nAbaikan email ini jika Anda tidak merasa memintanya.`,
    html: `<div style="font-family:sans-serif;background:#F4F1EA;color:#151515;padding:32px;">
      <h1 style="font-family:Georgia,serif;font-weight:500;">M1 Footwear</h1>
      <p>Halo ${safeName},</p>
      <p>Klik tombol berikut untuk mengatur ulang kata sandi akun Anda:</p>
      <p><a href="${safeUrl}" style="display:inline-block;background:#151515;color:#F4F1EA;padding:12px 24px;text-decoration:none;">Atur Ulang Kata Sandi</a></p>
      <p style="font-size:12px;color:#524E48;">Abaikan email ini bila Anda tidak mengajukan permintaan ini.</p>
    </div>`,
  };
}
