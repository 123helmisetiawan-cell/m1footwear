<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ProductVariant extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'product_variant';

    protected $casts = [
        'priceIdr' => 'integer',
        'discountPriceIdr' => 'integer',
        'weightGrams' => 'integer',
        'isActive' => 'boolean',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'productId', 'id');
    }

    public function color(): BelongsTo
    {
        return $this->belongsTo(Color::class, 'colorId', 'id');
    }

    public function size(): BelongsTo
    {
        return $this->belongsTo(Size::class, 'sizeId', 'id');
    }

    public function inventory(): HasOne
    {
        return $this->hasOne(Inventory::class, 'variantId', 'id');
    }

    public function inventoryMovements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class, 'variantId', 'id');
    }

    public function stockReservations(): HasMany
    {
        return $this->hasMany(StockReservation::class, 'variantId', 'id');
    }

    public function cartItems(): HasMany
    {
        return $this->hasMany(CartItem::class, 'variantId', 'id');
    }

    public function wishlistItems(): HasMany
    {
        return $this->hasMany(WishlistItem::class, 'variantId', 'id');
    }

    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'variantId', 'id');
    }

    public function restockNotifications(): HasMany
    {
        return $this->hasMany(RestockNotification::class, 'variantId', 'id');
    }
}
