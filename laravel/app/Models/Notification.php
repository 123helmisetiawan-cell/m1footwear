<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Notification extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'notification';

    public const UPDATED_AT = null;

    protected $casts = [
        'metadata' => 'array',
        'readAt' => 'datetime',
        'sentAt' => 'datetime',
        'createdAt' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }
}
