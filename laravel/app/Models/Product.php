<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'product';

    protected $casts = [
        'basePriceIdr' => 'integer',
        'compareAtPriceIdr' => 'integer',
        'weightGrams' => 'integer',
        'isActive' => 'boolean',
        'isPublished' => 'boolean',
        'isNewArrival' => 'boolean',
        'isFeatured' => 'boolean',
        'isFeaturedBestSeller' => 'boolean',
        'bestSellerRank' => 'integer',
        'publishedAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'categoryId', 'id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class, 'productId', 'id');
    }

    public function models3D(): HasMany
    {
        return $this->hasMany(ProductModel3D::class, 'productId', 'id');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class, 'productId', 'id');
    }

    public function wishlistItems(): HasMany
    {
        return $this->hasMany(WishlistItem::class, 'productId', 'id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class, 'productId', 'id');
    }
}
