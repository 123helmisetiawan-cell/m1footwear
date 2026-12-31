<?php

declare(strict_types=1);

namespace App\Services;

use InvalidArgumentException;

final class CheckoutPricingService
{
    /**
     * @param  list<array{variantId: string, priceIdr: int, discountPriceIdr: ?int, quantity: int}>  $items
     * @return array{
     *     lines: list<array{variantId: string, unitPriceIdr: int, discountIdr: int, finalUnitPriceIdr: int, quantity: int, lineTotalIdr: int, lineDiscountTotalIdr: int}>,
     *     subtotalIdr: int, productDiscountIdr: int, itemsTotalAfterProductDiscountIdr: int,
     *     voucherDiscountIdr: int, shippingCostIdr: int, taxIdr: int, totalIdr: int
     * }
     */
    public static function compute(
        array $items,
        int $voucherDiscountIdr = 0,
        int $shippingCostIdr = 0,
        float $taxRatePercent = 0
    ): array {
        if ($items === []) {
            throw new InvalidArgumentException('Pesanan harus memiliki minimal satu item.');
        }

        $lines = [];
        foreach ($items as $item) {
            if (! is_int($item['quantity']) || $item['quantity'] <= 0) {
                throw new InvalidArgumentException(
                    "Jumlah item untuk varian {$item['variantId']} harus >= 1."
                );
            }

            $price = Idr::resolveUnitPrice($item['priceIdr'], $item['discountPriceIdr']);
            $lines[] = [
                'variantId' => $item['variantId'],
                ...$price,
                'quantity' => $item['quantity'],
                'lineTotalIdr' => Idr::multiply($price['finalUnitPriceIdr'], $item['quantity']),
                'lineDiscountTotalIdr' => Idr::multiply($price['discountIdr'], $item['quantity']),
            ];
        }

        $subtotalIdr = 0;
        $productDiscountIdr = 0;
        foreach ($lines as $line) {
            $subtotalIdr = Idr::add(
                $subtotalIdr,
                Idr::multiply($line['unitPriceIdr'], $line['quantity'])
            );
            $productDiscountIdr = Idr::add($productDiscountIdr, $line['lineDiscountTotalIdr']);
        }
        $itemsTotalAfterProductDiscountIdr = $subtotalIdr - $productDiscountIdr;
        $voucherDiscountIdr = min(
            Idr::assertAmount($voucherDiscountIdr, 'voucherDiscountIdr'),
            $itemsTotalAfterProductDiscountIdr
        );
        $shippingCostIdr = Idr::assertAmount($shippingCostIdr, 'shippingCostIdr');

        if (! is_finite($taxRatePercent) || $taxRatePercent < 0 || $taxRatePercent > 50) {
            throw new InvalidArgumentException('taxRatePercent tidak valid.');
        }

        $taxableBase = $itemsTotalAfterProductDiscountIdr - $voucherDiscountIdr;
        $taxIdr = (int) floor(($taxableBase * $taxRatePercent) / 100);
        $totalIdr = Idr::add(
            Idr::add($taxableBase, $taxIdr),
            $shippingCostIdr
        );

        return [
            'lines' => $lines,
            'subtotalIdr' => $subtotalIdr,
            'productDiscountIdr' => $productDiscountIdr,
            'itemsTotalAfterProductDiscountIdr' => $itemsTotalAfterProductDiscountIdr,
            'voucherDiscountIdr' => $voucherDiscountIdr,
            'shippingCostIdr' => $shippingCostIdr,
            'taxIdr' => $taxIdr,
            'totalIdr' => $totalIdr,
        ];
    }
}
