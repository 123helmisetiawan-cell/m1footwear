<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLog extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'audit_log';

    public const UPDATED_AT = null;

    protected $casts = [
        'before' => 'array',
        'after' => 'array',
        'createdAt' => 'datetime',
    ];

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actorId', 'id');
    }
}
