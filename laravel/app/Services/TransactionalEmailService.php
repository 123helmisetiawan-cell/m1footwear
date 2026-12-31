<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

final class TransactionalEmailService
{
    public static function escapeHtml(string $raw): string
    {
        return htmlspecialchars($raw, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /**
     * @return array{sent: bool, providerId?: string, skipped?: bool, reason?: string}
     */
    public function send(string $to, string $subject, string $html, string $text): array
    {
        $apiKey = config('services.resend.key');
        $from = config('services.resend.from');
        $missing = [];
        if (! is_string($apiKey) || $apiKey === '') {
            $missing[] = 'RESEND_API_KEY';
        }
        if (! is_string($from) || trim($from) === '') {
            $missing[] = 'EMAIL_FROM';
        }
        if ($missing !== []) {
            Log::warning('Pengiriman email dilewati karena konfigurasi Resend belum lengkap.', [
                'subject' => $subject,
                'missing' => $missing,
            ]);

            return [
                'sent' => false,
                'skipped' => true,
                'reason' => 'Konfigurasi belum lengkap: '.implode(', ', $missing).'.',
            ];
        }

        $response = Http::withToken($apiKey)
            ->acceptJson()
            ->timeout(15)
            ->post('https://api.resend.com/emails', [
                'from' => $from,
                'to' => [$to],
                'subject' => $subject,
                'html' => $html,
                'text' => $text,
            ]);

        if (! $response->successful()) {
            Log::error('Resend mengembalikan error.', ['status' => $response->status()]);

            return ['sent' => false, 'reason' => "Resend HTTP {$response->status()}"];
        }

        $data = $response->json();

        return [
            'sent' => true,
            ...((is_array($data) && is_string($data['id'] ?? null))
                ? ['providerId' => $data['id']]
                : []),
        ];
    }

    /**
     * @return array{subject: string, text: string, html: string}
     */
    public function buildGuestTrackingEmail(
        string $orderNumber,
        string $trackingUrl,
        string $recipientName
    ): array {
        $safeName = self::escapeHtml($recipientName);
        $safeOrder = self::escapeHtml($orderNumber);
        $safeUrl = self::escapeHtml($trackingUrl);

        return [
            'subject' => "Pesanan M1 Footwear {$orderNumber} — Tautan Pelacakan",
            'text' => "Halo {$recipientName},\n\nPesanan Anda {$orderNumber} telah dibuat.\nLacak status pesanan Anda melalui tautan aman berikut:\n{$trackingUrl}\n\nJangan bagikan tautan ini kepada pihak lain.",
            'html' => '<div style="font-family:sans-serif;background:#F4F1EA;color:#151515;padding:32px;">'
                .'<h1 style="font-family:Georgia,serif;font-weight:500;">M1 Footwear</h1>'
                ."<p>Halo {$safeName},</p>"
                ."<p>Pesanan Anda <strong>{$safeOrder}</strong> telah tercatat. Reservasi stok berlaku selama 30 menit sesuai batas waktu pembayaran Midtrans.</p>"
                ."<p><a href=\"{$safeUrl}\" style=\"display:inline-block;background:#151515;color:#F4F1EA;padding:12px 24px;text-decoration:none;\">Lacak Pesanan</a></p>"
                .'<p style="font-size:12px;color:#524E48;">Simpan tautan ini baik-baik dan jangan bagikan kepada pihak lain.</p>'
                .'</div>',
        ];
    }

    /**
     * @return array{subject: string, text: string, html: string}
     */
    public function buildOrderStatusEmail(
        string $orderNumber,
        string $newStatusLabel,
        string $recipientName,
        string $detailUrl
    ): array {
        $safeName = self::escapeHtml($recipientName);
        $safeOrder = self::escapeHtml($orderNumber);
        $safeStatus = self::escapeHtml($newStatusLabel);
        $safeUrl = self::escapeHtml($detailUrl);

        return [
            'subject' => "Pembaruan Status {$orderNumber}: {$newStatusLabel}",
            'text' => "Halo {$recipientName},\n\nStatus pesanan {$orderNumber} kini: {$newStatusLabel}.\nLihat detail: {$detailUrl}",
            'html' => '<div style="font-family:sans-serif;background:#F4F1EA;color:#151515;padding:32px;">'
                .'<h1 style="font-family:Georgia,serif;font-weight:500;">M1 Footwear</h1>'
                ."<p>Halo {$safeName},</p>"
                ."<p>Status pesanan <strong>{$safeOrder}</strong> telah diperbarui menjadi <strong>{$safeStatus}</strong>.</p>"
                ."<p><a href=\"{$safeUrl}\" style=\"display:inline-block;background:#6E262C;color:#F4F1EA;padding:12px 24px;text-decoration:none;\">Lihat Detail Pesanan</a></p>"
                .'</div>',
        ];
    }

    /**
     * @return array{subject: string, text: string, html: string}
     */
    public function buildPasswordResetEmail(string $recipientName, string $resetUrl): array
    {
        $safeName = self::escapeHtml($recipientName);
        $safeUrl = self::escapeHtml($resetUrl);

        return [
            'subject' => 'Atur Ulang Kata Sandi Akun M1 Footwear',
            'text' => "Halo {$recipientName},\n\nKami menerima permintaan pengaturan ulang kata sandi.\nBuka tautan berikut:\n{$resetUrl}\n\nAbaikan email ini jika Anda tidak merasa memintanya.",
            'html' => '<div style="font-family:sans-serif;background:#F4F1EA;color:#151515;padding:32px;">'
                .'<h1 style="font-family:Georgia,serif;font-weight:500;">M1 Footwear</h1>'
                ."<p>Halo {$safeName},</p>"
                .'<p>Klik tombol berikut untuk mengatur ulang kata sandi akun Anda:</p>'
                ."<p><a href=\"{$safeUrl}\" style=\"display:inline-block;background:#151515;color:#F4F1EA;padding:12px 24px;text-decoration:none;\">Atur Ulang Kata Sandi</a></p>"
                .'<p style="font-size:12px;color:#524E48;">Abaikan email ini bila Anda tidak mengajukan permintaan ini.</p>'
                .'</div>',
        ];
    }
}
