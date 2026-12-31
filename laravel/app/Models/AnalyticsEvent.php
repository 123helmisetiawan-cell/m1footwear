<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnalyticsEvent extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'analytics_event';

    public const UPDATED_AT = null;

    protected $casts = [
        'payload' => 'array',
        'consentGranted' => 'boolean',
        'createdAt' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }
}
