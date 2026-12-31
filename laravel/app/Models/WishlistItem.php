<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WishlistItem extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'wishlist_item';

    public const UPDATED_AT = null;

    protected $casts = [
        'createdAt' => 'datetime',
    ];

    public function wishlist(): BelongsTo
    {
        return $this->belongsTo(Wishlist::class, 'wishlistId', 'id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'productId', 'id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variantId', 'id');
    }
}
