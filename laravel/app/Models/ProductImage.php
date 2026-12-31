<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductImage extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'product_image';

    public const UPDATED_AT = null;

    protected $casts = [
        'isPrimary' => 'boolean',
        'sortOrder' => 'integer',
        'createdAt' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'productId', 'id');
    }

    public function color(): BelongsTo
    {
        return $this->belongsTo(Color::class, 'colorId', 'id');
    }
}
