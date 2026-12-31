<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Inventory extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'inventory';

    public const CREATED_AT = null;

    protected $casts = [
        'onHandQty' => 'integer',
        'reservedQty' => 'integer',
        'lowStockThreshold' => 'integer',
        'version' => 'integer',
        'updatedAt' => 'datetime',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variantId', 'id');
    }
}
