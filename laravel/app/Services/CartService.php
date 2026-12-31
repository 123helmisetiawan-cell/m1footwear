<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\BusinessException;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Inventory;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;

final class CartService
{
    /**
     * @return array{
     *     cartId: ?string, items: list<array<string, mixed>>, totalQuantity: int,
     *     subtotalIdr: int, discountIdr: int, totalIdr: int, totalWeightGrams: int
     * }
     */
    public function getSummary(CartOwner $owner): array
    {
        $cart = $this->findCart($owner);
        if (! $cart) {
            return $this->emptySummary();
        }

        $rows = $cart->items()
            ->orderBy('createdAt')
            ->with([
                'variant.color',
                'variant.size',
                'variant.inventory',
                'variant.product.category',
                'variant.product.images' => static fn ($query) => $query->orderBy('sortOrder'),
            ])
            ->get();

        $subtotalIdr = 0;
        $discountIdr = 0;
        $totalQuantity = 0;
        $totalWeightGrams = 0;
        $items = [];

        foreach ($rows as $row) {
            $variant = $row->variant;
            $product = $variant->product;
            $price = Idr::resolveUnitPrice($variant->priceIdr, $variant->discountPriceIdr);
            $availableStock = max(
                0,
                (int) ($variant->inventory?->onHandQty ?? 0)
                    - (int) ($variant->inventory?->reservedQty ?? 0)
            );
            $weightGrams = (int) ($variant->weightGrams ?? $product->weightGrams);
            $lineTotalIdr = Idr::multiply($price['finalUnitPriceIdr'], $row->quantity);
            $subtotalIdr = Idr::add(
                $subtotalIdr,
                Idr::multiply($price['unitPriceIdr'], $row->quantity)
            );
            $discountIdr = Idr::add(
                $discountIdr,
                Idr::multiply($price['discountIdr'], $row->quantity)
            );
            $totalQuantity += $row->quantity;
            $totalWeightGrams += $weightGrams * $row->quantity;

            $primaryImage = $product->images->firstWhere('isPrimary', true)
                ?? $product->images->first();

            $items[] = [
                'id' => $row->id,
                'variantId' => $variant->id,
                'productId' => $variant->productId,
                'productName' => $product->name,
                'productSlug' => $product->slug,
                'categoryId' => $product->categoryId,
                'categoryName' => $product->category->name,
                'sku' => $variant->sku,
                'colorName' => $variant->color->name,
                'colorHex' => $variant->color->hexCode,
                'sizeCode' => $variant->size->code,
                'euSize' => $variant->size->euSize,
                'imageUrl' => $primaryImage?->url,
                'unitPriceIdr' => $price['unitPriceIdr'],
                'discountIdr' => $price['discountIdr'],
                'finalUnitPriceIdr' => $price['finalUnitPriceIdr'],
                'quantity' => $row->quantity,
                'availableStock' => $availableStock,
                'weightGrams' => $weightGrams,
                'lineTotalIdr' => $lineTotalIdr,
            ];
        }

        return [
            'cartId' => $cart->id,
            'items' => $items,
            'totalQuantity' => $totalQuantity,
            'subtotalIdr' => $subtotalIdr,
            'discountIdr' => $discountIdr,
            'totalIdr' => $subtotalIdr - $discountIdr,
            'totalWeightGrams' => $totalWeightGrams,
        ];
    }

    public function addItem(CartOwner $owner, string $variantId, int $quantity): array
    {
        if ($quantity <= 0) {
            throw new BusinessException(
                'Jumlah barang harus bilangan bulat >= 1.',
                'INVALID_QTY'
            );
        }

        $variant = ProductVariant::query()
            ->with(['inventory', 'product'])
            ->find($variantId);

        if (! $variant || ! $variant->isActive
            || ! $variant->product->isActive || ! $variant->product->isPublished) {
            throw new BusinessException(
                'Varian produk tidak ditemukan atau tidak aktif.',
                'VARIANT_NOT_FOUND',
                404
            );
        }

        $available = max(
            0,
            (int) ($variant->inventory?->onHandQty ?? 0)
                - (int) ($variant->inventory?->reservedQty ?? 0)
        );
        if ($available <= 0) {
            throw new BusinessException('Stok ukuran ini sedang habis.', 'OUT_OF_STOCK', 409);
        }

        $cart = $this->getOrCreateCart($owner);
        $item = CartItem::query()
            ->where('cartId', $cart->id)
            ->where('variantId', $variantId)
            ->first();
        $nextQuantity = (int) ($item?->quantity ?? 0) + $quantity;

        if ($nextQuantity > $available) {
            throw new BusinessException(
                "Jumlah melebihi stok tersedia ({$available} pasang).",
                'EXCEEDS_STOCK',
                409
            );
        }

        $item ??= new CartItem;
        $item->forceFill([
            'cartId' => $cart->id,
            'variantId' => $variantId,
            'quantity' => $nextQuantity,
        ])->save();

        return $this->getSummary($owner);
    }

    public function updateItemQuantity(CartOwner $owner, string $itemId, int $quantity): array
    {
        $cart = $this->findCart($owner);
        if (! $cart) {
            throw new BusinessException('Keranjang tidak ditemukan.', 'CART_NOT_FOUND', 404);
        }

        $item = CartItem::query()
            ->where('cartId', $cart->id)
            ->with('variant.inventory')
            ->find($itemId);
        if (! $item) {
            throw new BusinessException('Item keranjang tidak ditemukan.', 'ITEM_NOT_FOUND', 404);
        }
        if ($quantity <= 0) {
            $item->delete();

            return $this->getSummary($owner);
        }

        $available = max(
            0,
            (int) ($item->variant->inventory?->onHandQty ?? 0)
                - (int) ($item->variant->inventory?->reservedQty ?? 0)
        );
        if ($quantity > $available) {
            throw new BusinessException(
                "Stok tersisa hanya {$available} pasang.",
                'EXCEEDS_STOCK',
                409
            );
        }

        $item->forceFill(['quantity' => $quantity])->save();

        return $this->getSummary($owner);
    }

    public function removeItem(CartOwner $owner, string $itemId): array
    {
        $cart = $this->findCart($owner);
        if (! $cart) {
            throw new BusinessException('Keranjang tidak ditemukan.', 'CART_NOT_FOUND', 404);
        }

        CartItem::query()->where('cartId', $cart->id)->where('id', $itemId)->delete();

        return $this->getSummary($owner);
    }

    /**
     * @return array{cart: array<string, mixed>, adjustments: list<array<string, mixed>>}
     */
    public function mergeGuestCartIntoUserCart(string $userId, string $guestSessionTokenHash): array
    {
        $adjustments = DB::transaction(function () use ($userId, $guestSessionTokenHash): array {
            $guestCart = Cart::query()
                ->where('sessionTokenHash', $guestSessionTokenHash)
                ->with('items')
                ->first();

            if (! $guestCart || $guestCart->items->isEmpty()) {
                return [];
            }

            $userCart = Cart::query()->where('userId', $userId)->with('items')->first();
            if (! $userCart) {
                $userCart = Cart::forceCreate(['userId' => $userId]);
                $userCart->load('items');
            }

            $guestItems = $guestCart->items
                ->map(static fn (CartItem $item): array => [
                    'variantId' => $item->variantId,
                    'quantity' => $item->quantity,
                ])->all();
            $userItems = $userCart->items
                ->map(static fn (CartItem $item): array => [
                    'variantId' => $item->variantId,
                    'quantity' => $item->quantity,
                ])->all();
            $variantIds = array_values(array_unique(array_column([...$guestItems, ...$userItems], 'variantId')));
            $stockByVariant = Inventory::query()
                ->whereIn('variantId', $variantIds)
                ->get(['variantId', 'onHandQty', 'reservedQty'])
                ->mapWithKeys(static fn (Inventory $inventory): array => [
                    $inventory->variantId => max(0, $inventory->onHandQty - $inventory->reservedQty),
                ])->all();

            $merged = CartMergeService::merge($guestItems, $userItems, $stockByVariant);

            $userCart->items()->delete();
            foreach ($merged['items'] as $item) {
                $cartItem = new CartItem;
                $cartItem->forceFill([
                    'cartId' => $userCart->id,
                    'variantId' => $item['variantId'],
                    'quantity' => $item['quantity'],
                ])->save();
            }

            $guestCart->delete();

            return $merged['adjustments'];
        });

        return [
            'cart' => $this->getSummary(CartOwner::user($userId)),
            'adjustments' => $adjustments,
        ];
    }

    private function findCart(CartOwner $owner): ?Cart
    {
        return Cart::query()
            ->where($owner->userId !== null ? 'userId' : 'sessionTokenHash',
                $owner->userId ?? $owner->sessionTokenHash)
            ->first();
    }

    private function getOrCreateCart(CartOwner $owner): Cart
    {
        $cart = $this->findCart($owner);
        if ($cart) {
            return $cart;
        }

        return Cart::forceCreate([
            'userId' => $owner->userId,
            'sessionTokenHash' => $owner->sessionTokenHash,
            'expiresAt' => $owner->userId === null ? now()->addDays(30) : null,
        ]);
    }

    /**
     * @return array{
     *     cartId: null, items: list<never>, totalQuantity: int,
     *     subtotalIdr: int, discountIdr: int, totalIdr: int, totalWeightGrams: int
     * }
     */
    private function emptySummary(): array
    {
        return [
            'cartId' => null,
            'items' => [],
            'totalQuantity' => 0,
            'subtotalIdr' => 0,
            'discountIdr' => 0,
            'totalIdr' => 0,
            'totalWeightGrams' => 0,
        ];
    }
}
