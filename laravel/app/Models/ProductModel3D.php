<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductModel3D extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'product_model_3d';

    protected $casts = [
        'fileSizeBytes' => 'integer',
        'triangleCount' => 'integer',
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
}
