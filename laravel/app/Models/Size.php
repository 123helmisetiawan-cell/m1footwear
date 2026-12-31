<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Size extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'size';

    public const UPDATED_AT = null;

    protected $casts = [
        'footLengthMm' => 'integer',
        'sortOrder' => 'integer',
        'createdAt' => 'datetime',
    ];

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class, 'sizeId', 'id');
    }
}
