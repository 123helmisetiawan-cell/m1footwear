<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\IntegrationException;
use Illuminate\Support\Facades\Http;

final class MidtransService
{
    /**
     * @param  array{orderId: string, statusCode: string, grossAmount: string, serverKey: string}  $input
     */
    public static function computeSignature(array $input): string
    {
        return hash(
            'sha512',
            $input['orderId'].$input['statusCode'].$input['grossAmount'].$input['serverKey']
        );
    }

    /**
     * @param  array{order_id: string, status_code: string, gross_amount: string, signature_key: string}  $payload
     */
    public static function verifySignature(array $payload, string $serverKey): bool
    {
        if ($serverKey === '') {
            return false;
        }

        $expected = self::computeSignature([
            'orderId' => $payload['order_id'],
            'statusCode' => $payload['status_code'],
            'grossAmount' => $payload['gross_amount'],
            'serverKey' => $serverKey,
        ]);

        return hash_equals($expected, strtolower($payload['signature_key']));
    }

    /**
     * @param  array{order_id: string, transaction_id?: ?string, transaction_status: string, status_code: string}  $payload
     */
    public static function idempotencyKey(array $payload): string
    {
        return sprintf(
            'midtrans:%s:%s:%s:%s',
            $payload['order_id'],
            $payload['transaction_id'] ?? 'no-tx',
            $payload['transaction_status'],
            $payload['status_code']
        );
    }

    public static function mapStatus(string $transactionStatus, ?string $fraudStatus = null): string
    {
        $status = strtolower($transactionStatus);
        if ($status === 'capture') {
            return $fraudStatus === 'challenge' ? 'PENDING' : 'CAPTURE';
        }

        return match ($status) {
            'settlement' => 'SETTLEMENT',
            'deny' => 'DENY',
            'cancel' => 'CANCEL',
            'expire' => 'EXPIRE',
            'refund' => 'REFUND',
            'partial_refund' => 'PARTIAL_REFUND',
            default => 'PENDING',
        };
    }

    public static function isPaidStatus(string $status): bool
    {
        return in_array($status, ['SETTLEMENT', 'CAPTURE'], true);
    }

    /**
     * @return array{token: string, redirectUrl: string}
     */
    public function createSnapTransaction(
        string $orderNumber,
        int $grossAmountIdr,
        string $customerName,
        string $customerEmail,
        string $customerPhone,
        int $expiryMinutes
    ): array {
        $serverKey = config('services.midtrans.server_key');
        if (! is_string($serverKey) || $serverKey === ''
            || ! config('services.midtrans.client_key')) {
            throw new IntegrationException(
                'Midtrans Sandbox belum dikonfigurasi (MIDTRANS_SERVER_KEY / MIDTRANS_CLIENT_KEY).',
                'MIDTRANS_NOT_CONFIGURED'
            );
        }

        Idr::assertAmount($grossAmountIdr, 'grossAmountIdr');
        if ($expiryMinutes < 1) {
            throw new IntegrationException('Durasi pembayaran tidak valid.', 'MIDTRANS_INVALID_EXPIRY', 500);
        }

        $endpoint = config('services.midtrans.is_production')
            ? 'https://app.midtrans.com/snap/v1/transactions'
            : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->post($endpoint, [
                'transaction_details' => [
                    'order_id' => $orderNumber,
                    'gross_amount' => $grossAmountIdr,
                ],
                'customer_details' => [
                    'first_name' => $customerName,
                    'email' => $customerEmail,
                    'phone' => $customerPhone,
                ],
                'expiry' => [
                    'unit' => 'minute',
                    'duration' => $expiryMinutes,
                ],
            ]);

        if (! $response->successful()) {
            throw new IntegrationException(
                "Midtrans Snap mengembalikan HTTP {$response->status()}.",
                'MIDTRANS_SNAP_ERROR',
                502
            );
        }

        $data = $response->json();
        if (! is_array($data)
            || ! is_string($data['token'] ?? null)
            || ! is_string($data['redirect_url'] ?? null)) {
            throw new IntegrationException(
                'Respons Midtrans Snap tidak berisi token atau redirect_url.',
                'MIDTRANS_INVALID_RESPONSE',
                502
            );
        }

        return ['token' => $data['token'], 'redirectUrl' => $data['redirect_url']];
    }
}
