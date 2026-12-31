<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReturnRequest extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'return_request';

    protected $casts = [
        'evidenceUrls' => 'array',
        'refundAmountIdr' => 'integer',
        'resolvedAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'orderId', 'id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }

    public function resolvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolvedById', 'id');
    }
}
