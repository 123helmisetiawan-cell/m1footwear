<?php

declare(strict_types=1);

namespace App\Services;

use Carbon\CarbonImmutable;
use DateTimeInterface;

final class VoucherService
{
    /**
     * @param  array<string, mixed>  $voucher
     * @param  list<array{categoryId: string, lineTotalIdr: int}>  $lines
     * @return array<string, mixed>
     */
    public static function evaluate(
        array $voucher,
        array $lines,
        int $userRedemptionCount,
        ?DateTimeInterface $now = null
    ): array {
        $now = $now ? CarbonImmutable::instance($now) : CarbonImmutable::now();
        $startsAt = CarbonImmutable::parse($voucher['startsAt']);
        $endsAt = CarbonImmutable::parse($voucher['endsAt']);

        if (! $voucher['isActive']) {
            return self::failure('INACTIVE', 'Voucher sedang tidak aktif.');
        }
        if ($now->lt($startsAt)) {
            return self::failure('NOT_STARTED', 'Voucher belum memasuki masa berlaku.');
        }
        if ($now->gt($endsAt)) {
            return self::failure('EXPIRED', 'Masa berlaku voucher telah berakhir.');
        }
        if ($voucher['globalQuota'] !== null && $voucher['usedCount'] >= $voucher['globalQuota']) {
            return self::failure('GLOBAL_QUOTA_EXHAUSTED', 'Kuota voucher telah habis.');
        }
        if ($userRedemptionCount >= $voucher['perUserLimit']) {
            return self::failure('USER_LIMIT_REACHED', 'Anda sudah mencapai batas penggunaan voucher ini.');
        }

        $eligibleLines = $voucher['categoryId'] === null
            ? $lines
            : array_values(array_filter(
                $lines,
                static fn (array $line): bool => $line['categoryId'] === $voucher['categoryId']
            ));

        if ($eligibleLines === []) {
            return self::failure(
                'CATEGORY_NOT_ELIGIBLE',
                'Voucher tidak berlaku untuk kategori produk di keranjang Anda.'
            );
        }

        $totalSubtotalIdr = self::sumLines($lines);
        $eligibleSubtotalIdr = self::sumLines($eligibleLines);
        if ($totalSubtotalIdr < $voucher['minOrderIdr']) {
            $minimum = number_format((int) $voucher['minOrderIdr'], 0, ',', '.');

            return self::failure(
                'MIN_ORDER_NOT_MET',
                "Minimum transaksi untuk voucher ini adalah Rp {$minimum}."
            );
        }

        if ($voucher['type'] === 'PERCENTAGE') {
            $percentage = max(0, min(100, (int) $voucher['value']));
            $discountIdr = (int) floor(($eligibleSubtotalIdr * $percentage) / 100);
            if ($voucher['maxDiscountIdr'] !== null) {
                $discountIdr = min($discountIdr, (int) $voucher['maxDiscountIdr']);
            }
        } else {
            $discountIdr = Idr::assertAmount((int) $voucher['value'], 'voucher.value');
        }

        $discountIdr = min($discountIdr, $eligibleSubtotalIdr);

        return [
            'valid' => true,
            'voucherId' => $voucher['id'],
            'code' => $voucher['code'],
            'discountIdr' => $discountIdr,
            'eligibleSubtotalIdr' => $eligibleSubtotalIdr,
        ];
    }

    /**
     * @return array{valid: false, code: string, message: string}
     */
    private static function failure(string $code, string $message): array
    {
        return ['valid' => false, 'code' => $code, 'message' => $message];
    }

    /**
     * @param  list<array{categoryId: string, lineTotalIdr: int}>  $lines
     */
    private static function sumLines(array $lines): int
    {
        return array_sum(array_map(
            static fn (array $line): int => Idr::assertAmount($line['lineTotalIdr'], 'lineTotalIdr'),
            $lines
        ));
    }
}
