<?php

declare(strict_types=1);

namespace App\Services;

use InvalidArgumentException;

final class Idr
{
    private const MAX_SAFE_INTEGER = 9007199254740991;

    public static function assertAmount(int $amount, string $field = 'amountIdr'): int
    {
        if ($amount < 0 || $amount > self::MAX_SAFE_INTEGER) {
            throw new InvalidArgumentException("{$field} harus berupa bilangan bulat Rupiah dalam rentang aman.");
        }

        return $amount;
    }

    public static function multiply(int $amount, int $quantity, string $field = 'amountIdr'): int
    {
        self::assertAmount($amount, $field);
        if ($quantity < 0 || ($amount !== 0 && $quantity > intdiv(self::MAX_SAFE_INTEGER, $amount))) {
            throw new InvalidArgumentException("{$field} melebihi batas bilangan aman.");
        }

        return $amount * $quantity;
    }

    public static function add(int $left, int $right, string $field = 'amountIdr'): int
    {
        self::assertAmount($left, $field);
        self::assertAmount($right, $field);
        if ($right > self::MAX_SAFE_INTEGER - $left) {
            throw new InvalidArgumentException("{$field} melebihi batas bilangan aman.");
        }

        return $left + $right;
    }

    /**
     * @return array{unitPriceIdr: int, discountIdr: int, finalUnitPriceIdr: int}
     */
    public static function resolveUnitPrice(int $priceIdr, ?int $discountPriceIdr): array
    {
        self::assertAmount($priceIdr, 'priceIdr');

        if ($discountPriceIdr === null) {
            return [
                'unitPriceIdr' => $priceIdr,
                'discountIdr' => 0,
                'finalUnitPriceIdr' => $priceIdr,
            ];
        }

        self::assertAmount($discountPriceIdr, 'discountPriceIdr');
        if ($discountPriceIdr > $priceIdr) {
            throw new InvalidArgumentException('discountPriceIdr tidak boleh melebihi priceIdr.');
        }

        return [
            'unitPriceIdr' => $priceIdr,
            'discountIdr' => $priceIdr - $discountPriceIdr,
            'finalUnitPriceIdr' => $discountPriceIdr,
        ];
    }
}
