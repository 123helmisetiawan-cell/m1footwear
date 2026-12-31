<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Category;
use App\Models\Color;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Size;

final class CatalogService
{
    public const DEFAULT_PAGE_SIZE = 12;

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    public function query(array $params = []): array
    {
        $categories = Category::query()
            ->where('isActive', true)
            ->orderBy('displayOrder')
            ->get(['id', 'name', 'slug', 'description', 'imageUrl'])
            ->map(static fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'description' => $category->description,
                'imageUrl' => $category->imageUrl,
            ])->all();
        $colors = Color::query()
            ->orderBy('sortOrder')
            ->get(['id', 'name', 'slug', 'hexCode'])
            ->map(static fn (Color $color): array => [
                'id' => $color->id,
                'name' => $color->name,
                'slug' => $color->slug,
                'hexCode' => $color->hexCode,
            ])->all();
        $sizes = Size::query()
            ->orderBy('sortOrder')
            ->get(['id', 'code', 'euSize', 'ukSize', 'usSize', 'footLengthMm', 'sortOrder'])
            ->map(static fn (Size $size): array => [
                'id' => $size->id,
                'code' => $size->code,
                'euSize' => $size->euSize,
                'ukSize' => $size->ukSize,
                'usSize' => $size->usSize,
                'footLengthMm' => $size->footLengthMm,
                'sortOrder' => $size->sortOrder,
            ])->all();

        $products = Product::query()
            ->where('isActive', true)
            ->where('isPublished', true)
            ->with([
                'category',
                'images.color',
                'models3D' => static fn ($query) => $query->where('isActive', true),
                'variants' => static fn ($query) => $query->where('isActive', true),
                'variants.color',
                'variants.size',
                'variants.inventory',
            ])
            ->get();
        $soldBySlug = OrderItem::query()
            ->selectRaw('productSlugSnapshot, SUM(quantity) AS soldQuantity')
            ->whereHas('order', static fn ($query) => $query->where('status', 'SELESAI'))
            ->groupBy('productSlugSnapshot')
            ->pluck('soldQuantity', 'productSlugSnapshot')
            ->all();
        $dtos = $products
            ->map(fn (Product $product): array => $this->mapProduct(
                $product,
                (int) ($soldBySlug[$product->slug] ?? 0)
            ))
            ->all();

        $filtered = self::filterAndSort($dtos, $params);

        return [
            ...$filtered,
            'dataSource' => 'database',
            'availableCategories' => $categories,
            'availableColors' => $colors,
            'availableSizes' => $sizes,
        ];
    }

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    public static function filterAndSort(array $products, array $params = []): array
    {
        $query = strtolower(trim((string) ($params['q'] ?? '')));
        $category = strtolower(trim((string) ($params['category'] ?? '')));
        $color = strtolower(trim((string) ($params['color'] ?? '')));
        $size = strtoupper(trim((string) ($params['size'] ?? '')));
        $sort = $params['sort'] ?? 'terbaru';
        $page = max(1, (int) floor((float) ($params['page'] ?? 1)));
        $pageSize = min(24, max(1, (int) floor((float) ($params['pageSize'] ?? self::DEFAULT_PAGE_SIZE))));

        $filtered = array_values(array_filter($products, static function (array $product) use (
            $query,
            $category,
            $color,
            $size,
            $params
        ): bool {
            if ($query !== '') {
                $colorNames = implode(' ', array_column($product['colors'], 'name'));
                $haystack = strtolower(
                    $product['name'].' '.($product['shortDescription'] ?? '').' '
                    .$product['category']['name'].' '.$colorNames
                );
                if (! str_contains($haystack, $query)) {
                    return false;
                }
            }
            if ($category !== '' && strtolower($product['category']['slug']) !== $category) {
                return false;
            }
            if ($color !== '' && ! in_array($color, array_column($product['colors'], 'slug'), true)) {
                return false;
            }
            if ($size !== '') {
                $hasMatchingSize = false;
                foreach ($product['variants'] as $variant) {
                    if ($variant['sizeCode'] === $size
                        && (! ($params['inStockOnly'] ?? false) || $variant['availableStock'] > 0)) {
                        $hasMatchingSize = true;
                        break;
                    }
                }
                if (! $hasMatchingSize) {
                    return false;
                }
            }
            if (isset($params['minPrice']) && $product['basePriceIdr'] < (int) $params['minPrice']) {
                return false;
            }
            if (isset($params['maxPrice']) && $product['basePriceIdr'] > (int) $params['maxPrice']) {
                return false;
            }

            return ! ($params['inStockOnly'] ?? false) || $product['totalAvailableStock'] > 0;
        }));

        usort($filtered, static function (array $a, array $b) use ($sort): int {
            return match ($sort) {
                'harga-terendah' => $a['basePriceIdr'] <=> $b['basePriceIdr'],
                'harga-tertinggi' => $b['basePriceIdr'] <=> $a['basePriceIdr'],
                'populer' => ($b['soldQuantity'] <=> $a['soldQuantity'])
                    ?: (($a['bestSellerRank'] ?? 999) <=> ($b['bestSellerRank'] ?? 999)),
                default => strcmp($b['publishedAt'] ?? '', $a['publishedAt'] ?? ''),
            };
        });

        $totalCount = count($filtered);
        $totalPages = max(1, (int) ceil($totalCount / $pageSize));
        $safePage = min($page, $totalPages);

        return [
            'items' => array_slice($filtered, ($safePage - 1) * $pageSize, $pageSize),
            'totalCount' => $totalCount,
            'page' => $safePage,
            'pageSize' => $pageSize,
            'totalPages' => $totalPages,
            'hasActualSales' => count(array_filter(
                $filtered,
                static fn (array $product): bool => $product['soldQuantity'] > 0
            )) > 0,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getBySlug(string $slug): array
    {
        $result = $this->query(['pageSize' => 24]);
        $product = null;
        foreach ($result['items'] as $item) {
            if ($item['slug'] === $slug) {
                $product = $item;
                break;
            }
        }
        if (! $product) {
            return ['product' => null, 'related' => [], 'dataSource' => $result['dataSource']];
        }

        $related = array_values(array_filter(
            $result['items'],
            static fn (array $item): bool => $item['id'] !== $product['id']
        ));
        usort($related, static function (array $a, array $b) use ($product): int {
            return ((int) ($b['category']['slug'] === $product['category']['slug']))
                <=> ((int) ($a['category']['slug'] === $product['category']['slug']));
        });

        return [
            'product' => $product,
            'related' => array_slice($related, 0, 3),
            'dataSource' => $result['dataSource'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function homepageCollections(): array
    {
        $result = $this->query(['pageSize' => 24, 'sort' => 'terbaru']);
        $newArrivals = array_slice(array_values(array_filter(
            $result['items'],
            static fn (array $product): bool => $product['isNewArrival']
        )), 0, 4);
        $featured = array_slice(array_values(array_filter(
            $result['items'],
            static fn (array $product): bool => $product['isFeatured']
        )), 0, 3);

        if ($result['hasActualSales']) {
            $bestSellers = $result['items'];
            usort($bestSellers, static fn (array $a, array $b): int => $b['soldQuantity'] <=> $a['soldQuantity']);
        } else {
            $bestSellers = array_values(array_filter(
                $result['items'],
                static fn (array $product): bool => $product['isFeaturedBestSeller']
            ));
            usort($bestSellers, static fn (array $a, array $b): int => ($a['bestSellerRank'] ?? 999) <=> ($b['bestSellerRank'] ?? 999)
            );
        }

        return [
            'dataSource' => $result['dataSource'],
            'hasActualSales' => $result['hasActualSales'],
            'categories' => $result['availableCategories'],
            'newArrivals' => $newArrivals,
            'featured' => $featured,
            'bestSellers' => array_slice($bestSellers, 0, 4),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function searchSuggest(string $query, int $limit = 6): array
    {
        if (trim($query) === '') {
            return ['items' => [], 'dataSource' => 'database'];
        }

        $result = $this->query(['q' => $query, 'pageSize' => $limit]);

        return [
            'dataSource' => $result['dataSource'],
            'items' => array_map(static function (array $product): array {
                $primary = null;
                foreach ($product['images'] as $image) {
                    if ($image['isPrimary']) {
                        $primary = $image['url'];
                        break;
                    }
                }

                return [
                    'id' => $product['id'],
                    'name' => $product['name'],
                    'slug' => $product['slug'],
                    'categoryName' => $product['category']['name'],
                    'basePriceIdr' => $product['basePriceIdr'],
                    'imageUrl' => $primary ?? ($product['images'][0]['url'] ?? null),
                ];
            }, $result['items']),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function mapProduct(Product $product, int $soldQuantity): array
    {
        $colors = [];
        $sizes = [];
        $variants = [];
        foreach ($product->variants as $variant) {
            $color = $variant->color;
            $size = $variant->size;
            $colors[$color->slug] = [
                'id' => $color->id,
                'name' => $color->name,
                'slug' => $color->slug,
                'hexCode' => $color->hexCode,
            ];
            $sizes[$size->code] = [
                'id' => $size->id,
                'code' => $size->code,
                'euSize' => $size->euSize,
                'ukSize' => $size->ukSize,
                'usSize' => $size->usSize,
                'footLengthMm' => $size->footLengthMm,
                'sortOrder' => $size->sortOrder,
            ];
            $variants[] = [
                'id' => $variant->id,
                'sku' => $variant->sku,
                'colorId' => $variant->colorId,
                'colorSlug' => $color->slug,
                'colorName' => $color->name,
                'colorHex' => $color->hexCode,
                'sizeId' => $variant->sizeId,
                'sizeCode' => $size->code,
                'euSize' => $size->euSize,
                'priceIdr' => $variant->priceIdr,
                'discountPriceIdr' => $variant->discountPriceIdr,
                'availableStock' => max(
                    0,
                    (int) ($variant->inventory?->onHandQty ?? 0)
                        - (int) ($variant->inventory?->reservedQty ?? 0)
                ),
                'weightGrams' => $variant->weightGrams ?? 900,
            ];
        }

        $modelUrl = $this->availableModelUrl($product->models3D->first()?->glbUrl);
        $images = $product->images->map(static fn ($image): array => [
            'id' => $image->id,
            'url' => $image->url,
            'altText' => $image->altText,
            'angle' => $image->angle,
            'isPrimary' => $image->isPrimary,
            'colorSlug' => $image->color?->slug,
        ])->all();
        $publishedAt = $product->publishedAt?->toISOString();

        return [
            'id' => $product->id,
            'name' => $product->name,
            'slug' => $product->slug,
            'skuPrefix' => $product->skuPrefix,
            'shortDescription' => $product->shortDescription,
            'description' => $product->description,
            'material' => $product->material,
            'construction' => $product->construction,
            'careInstructions' => $product->careInstructions,
            'fitNote' => $product->fitNote,
            'basePriceIdr' => $product->basePriceIdr,
            'compareAtPriceIdr' => $product->compareAtPriceIdr,
            'isNewArrival' => $product->isNewArrival,
            'isFeatured' => $product->isFeatured,
            'isFeaturedBestSeller' => $product->isFeaturedBestSeller,
            'bestSellerRank' => $product->bestSellerRank,
            'hasModel3D' => $modelUrl !== null,
            'model3DUrl' => $modelUrl,
            'publishedAt' => $publishedAt,
            'category' => [
                'id' => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
                'description' => $product->category->description,
                'imageUrl' => $product->category->imageUrl,
            ],
            'images' => $images,
            'colors' => array_values($colors),
            'sizes' => collect(array_values($sizes))->sortBy('sortOrder')->values()->all(),
            'variants' => $variants,
            'totalAvailableStock' => array_sum(array_column($variants, 'availableStock')),
            'soldQuantity' => $soldQuantity,
            'seoTitle' => $product->seoTitle,
            'seoDescription' => $product->seoDescription,
        ];
    }

    private function availableModelUrl(?string $candidate): ?string
    {
        if (! $candidate) {
            return null;
        }
        $candidate = trim($candidate);
        if (str_starts_with($candidate, '/models/')) {
            $relative = explode('?', substr($candidate, strlen('/models/')))[0];
            $segments = explode('/', $relative);
            if (str_contains($candidate, '..')
                || str_contains($candidate, '\\')
                || ! preg_match('/\.glb(\?.*)?$/i', $candidate)) {
                return null;
            }

            $modelsDirectory = realpath(public_path('models'));
            $file = realpath(public_path('models/'.$relative));
            if (! $modelsDirectory || ! $file
                || ! str_starts_with($file, $modelsDirectory.DIRECTORY_SEPARATOR)) {
                return null;
            }

            return $candidate;
        }

        $url = parse_url($candidate);
        if (! is_array($url) || strtolower($url['scheme'] ?? '') !== 'https'
            || empty($url['host']) || isset($url['user'])
            || ! preg_match('/\.glb$/i', $url['path'] ?? '')) {
            return null;
        }

        return $candidate;
    }
}
