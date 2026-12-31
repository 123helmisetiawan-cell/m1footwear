<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RestockNotification extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'restock_notification';

    public const UPDATED_AT = null;

    protected $casts = [
        'notifiedAt' => 'datetime',
        'createdAt' => 'datetime',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variantId', 'id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }
}
