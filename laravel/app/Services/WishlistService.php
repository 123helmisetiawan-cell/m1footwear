<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\BusinessException;
use App\Models\Product;
use App\Models\Wishlist;
use App\Models\WishlistItem;

final class WishlistService
{
    /**
     * @return list<array<string, mixed>>
     */
    public function getForUser(string $userId): array
    {
        $wishlist = Wishlist::query()->where('userId', $userId)->first();
        if (! $wishlist) {
            return [];
        }

        return $wishlist->items()
            ->orderByDesc('createdAt')
            ->with([
                'product.category',
                'product.images' => static fn ($query) => $query->orderBy('sortOrder'),
            ])
            ->get()
            ->map(static function (WishlistItem $item): array {
                $image = $item->product->images->firstWhere('isPrimary', true)
                    ?? $item->product->images->first();

                return [
                    'id' => $item->id,
                    'productId' => $item->productId,
                    'productName' => $item->product->name,
                    'productSlug' => $item->product->slug,
                    'categoryName' => $item->product->category->name,
                    'basePriceIdr' => $item->product->basePriceIdr,
                    'imageUrl' => $image?->url,
                ];
            })->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function add(string $userId, string $productId): array
    {
        if (! Product::query()->whereKey($productId)->exists()) {
            throw new BusinessException('Produk tidak ditemukan.', 'PRODUCT_NOT_FOUND', 404);
        }

        $wishlist = Wishlist::query()->where('userId', $userId)->first();
        if (! $wishlist) {
            $wishlist = Wishlist::forceCreate(['userId' => $userId]);
        }

        $item = WishlistItem::query()
            ->where('wishlistId', $wishlist->id)
            ->where('productId', $productId)
            ->first();
        if (! $item) {
            $item = new WishlistItem;
            $item->forceFill(['wishlistId' => $wishlist->id, 'productId' => $productId])->save();
        }

        return $this->getForUser($userId);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function remove(string $userId, string $productId): array
    {
        $wishlist = Wishlist::query()->where('userId', $userId)->first();
        if (! $wishlist) {
            return [];
        }

        WishlistItem::query()
            ->where('wishlistId', $wishlist->id)
            ->where('productId', $productId)
            ->delete();

        return $this->getForUser($userId);
    }
}
