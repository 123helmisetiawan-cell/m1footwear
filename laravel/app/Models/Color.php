<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Color extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'color';

    public const UPDATED_AT = null;

    protected $casts = [
        'sortOrder' => 'integer',
        'createdAt' => 'datetime',
    ];

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class, 'colorId', 'id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class, 'colorId', 'id');
    }

    public function models3D(): HasMany
    {
        return $this->hasMany(ProductModel3D::class, 'colorId', 'id');
    }
}
