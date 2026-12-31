<?php

namespace Tests\Unit;

use App\Services\CatalogService;
use Tests\TestCase;

class CatalogServiceTest extends TestCase
{
    public function test_catalog_filters_stock_and_sorts_then_clamps_pagination(): void
    {
        $products = [
            $this->product('p-1', 'Sneaker Alpha', 'sneakers', 400000, 12, '2026-12-01', 0),
            $this->product('p-2', 'Sneaker Beta', 'sneakers', 300000, 20, '2026-12-02', 2),
            $this->product('p-3', 'Formal Gamma', 'formal', 250000, 5, '2026-12-03', 1),
        ];

        $result = CatalogService::filterAndSort($products, [
            'q' => 'sneaker',
            'category' => 'sneakers',
            'size' => 'eu42',
            'inStockOnly' => true,
            'sort' => 'harga-terendah',
            'page' => 8,
            'pageSize' => 1,
        ]);

        self::assertSame(1, $result['totalCount']);
        self::assertSame(1, $result['page']);
        self::assertSame('p-2', $result['items'][0]['id']);
        self::assertTrue($result['hasActualSales']);
    }

    /**
     * @return array<string, mixed>
     */
    private function product(
        string $id,
        string $name,
        string $category,
        int $price,
        int $sales,
        string $publishedAt,
        int $stock
    ): array {
        return [
            'id' => $id,
            'name' => $name,
            'slug' => $id,
            'shortDescription' => null,
            'category' => ['name' => ucfirst($category), 'slug' => $category],
            'colors' => [['name' => 'Charcoal', 'slug' => 'charcoal']],
            'variants' => [['sizeCode' => 'EU42', 'availableStock' => $stock]],
            'basePriceIdr' => $price,
            'totalAvailableStock' => $stock,
            'soldQuantity' => $sales,
            'bestSellerRank' => null,
            'publishedAt' => $publishedAt,
        ];
    }
}
