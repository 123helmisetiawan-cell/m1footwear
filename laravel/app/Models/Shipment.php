<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Shipment extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'shipment';

    protected $casts = [
        'costIdr' => 'integer',
        'estimatedDeliveryMinDays' => 'integer',
        'estimatedDeliveryMaxDays' => 'integer',
        'trackingEvents' => 'array',
        'shippedAt' => 'datetime',
        'deliveredAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'orderId', 'id');
    }
}
