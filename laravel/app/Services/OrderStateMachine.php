<?php

declare(strict_types=1);

namespace App\Services;

use DomainException;

final class OrderStateMachine
{
    private const ALLOWED_TRANSITIONS = [
        'MENUNGGU_PEMBAYARAN' => ['DIBAYAR', 'DIBATALKAN', 'KEDALUWARSA'],
        'DIBAYAR' => ['DIPROSES', 'DIBATALKAN'],
        'DIPROSES' => ['DIKIRIM', 'DIBATALKAN'],
        'DIKIRIM' => ['SELESAI'],
        'SELESAI' => [],
        'DIBATALKAN' => [],
        'KEDALUWARSA' => ['DIBAYAR'],
    ];

    public static function canTransition(string $from, string $to, string $source = 'ADMIN'): bool
    {
        if ($from === $to || ! in_array($to, self::ALLOWED_TRANSITIONS[$from] ?? [], true)) {
            return false;
        }
        if ($from === 'KEDALUWARSA' && $to === 'DIBAYAR') {
            return $source === 'WEBHOOK';
        }
        if ($source === 'CUSTOMER') {
            return $from === 'MENUNGGU_PEMBAYARAN' && $to === 'DIBATALKAN';
        }

        return true;
    }

    public static function assertTransition(string $from, string $to, string $source): void
    {
        if (! self::canTransition($from, $to, $source)) {
            throw new DomainException(
                "Transisi status pesanan tidak sah: {$from} -> {$to} (sumber: {$source})."
            );
        }
    }

    /**
     * @return array{nextOrderStatus: string, reconciliationStatus: string}
     */
    public static function resolveLatePaymentAction(bool $stockStillAvailable): array
    {
        return $stockStillAvailable
            ? [
                'nextOrderStatus' => 'DIBAYAR',
                'reconciliationStatus' => 'DIPROSES_SETELAH_KEDALUWARSA',
            ]
            : [
                'nextOrderStatus' => 'KEDALUWARSA',
                'reconciliationStatus' => 'PERLU_REFUND',
            ];
    }
}
