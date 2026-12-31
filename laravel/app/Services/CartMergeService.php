<?php

declare(strict_types=1);

namespace App\Services;

final class CartMergeService
{
    /**
     * @param  list<array{variantId: string, quantity: int}>  $guestItems
     * @param  list<array{variantId: string, quantity: int}>  $userItems
     * @param  array<string, int>  $availableStockByVariant
     * @return array{
     *     items: list<array{variantId: string, quantity: int}>,
     *     adjustments: list<array{variantId: string, requestedQuantity: int, finalQuantity: int, reason: string}>
     * }
     */
    public static function merge(
        array $guestItems,
        array $userItems,
        array $availableStockByVariant
    ): array {
        $combined = [];

        foreach ([...$userItems, ...$guestItems] as $item) {
            if (! isset($item['variantId'], $item['quantity'])
                || ! is_string($item['variantId'])
                || ! is_int($item['quantity'])
                || $item['quantity'] <= 0) {
                continue;
            }

            $combined[$item['variantId']] = ($combined[$item['variantId']] ?? 0) + $item['quantity'];
        }

        $items = [];
        $adjustments = [];

        foreach ($combined as $variantId => $requestedQuantity) {
            $availableStock = max(0, (int) floor($availableStockByVariant[$variantId] ?? 0));

            if ($availableStock === 0) {
                $adjustments[] = [
                    'variantId' => $variantId,
                    'requestedQuantity' => $requestedQuantity,
                    'finalQuantity' => 0,
                    'reason' => 'OUT_OF_STOCK',
                ];

                continue;
            }

            if ($requestedQuantity > $availableStock) {
                $items[] = ['variantId' => $variantId, 'quantity' => $availableStock];
                $adjustments[] = [
                    'variantId' => $variantId,
                    'requestedQuantity' => $requestedQuantity,
                    'finalQuantity' => $availableStock,
                    'reason' => 'CAPPED_TO_STOCK',
                ];

                continue;
            }

            $items[] = ['variantId' => $variantId, 'quantity' => $requestedQuantity];
        }

        return ['items' => $items, 'adjustments' => $adjustments];
    }
}
