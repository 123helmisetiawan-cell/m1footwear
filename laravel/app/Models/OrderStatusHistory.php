<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderStatusHistory extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'order_status_history';

    public const UPDATED_AT = null;

    protected $casts = [
        'createdAt' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'orderId', 'id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actorId', 'id');
    }
}
