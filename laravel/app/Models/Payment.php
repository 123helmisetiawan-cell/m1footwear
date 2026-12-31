<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'payment';

    protected $casts = [
        'grossAmountIdr' => 'integer',
        'paidAt' => 'datetime',
        'expiresAt' => 'datetime',
        'rawMeta' => 'array',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'orderId', 'id');
    }
}
