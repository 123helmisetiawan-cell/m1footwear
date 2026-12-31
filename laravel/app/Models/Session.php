<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Session extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'session';

    protected $casts = [
        'expiresAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    protected $hidden = [
        'token',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }
}
