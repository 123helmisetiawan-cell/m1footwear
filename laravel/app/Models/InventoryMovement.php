<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryMovement extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'inventory_movement';

    public const UPDATED_AT = null;

    protected $casts = [
        'quantityDelta' => 'integer',
        'balanceAfter' => 'integer',
        'createdAt' => 'datetime',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variantId', 'id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actorId', 'id');
    }
}
