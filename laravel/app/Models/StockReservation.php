<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockReservation extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'stock_reservation';

    protected $casts = [
        'quantity' => 'integer',
        'expiresAt' => 'datetime',
        'consumedAt' => 'datetime',
        'releasedAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variantId', 'id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'orderId', 'id');
    }
}
