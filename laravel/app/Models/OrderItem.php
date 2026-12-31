<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class OrderItem extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'order_item';

    public const UPDATED_AT = null;

    protected $casts = [
        'unitPriceIdrSnapshot' => 'integer',
        'discountIdrSnapshot' => 'integer',
        'finalUnitPriceIdr' => 'integer',
        'quantity' => 'integer',
        'lineTotalIdr' => 'integer',
        'createdAt' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'orderId', 'id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variantId', 'id');
    }

    public function review(): HasOne
    {
        return $this->hasOne(ProductReview::class, 'orderItemId', 'id');
    }
}
