<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AdminActivityLog extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'admin_activity_log';

    public const UPDATED_AT = null;

    protected $casts = [
        'metadata' => 'array',
        'createdAt' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }
}
