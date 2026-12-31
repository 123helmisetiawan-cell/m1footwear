<?php

namespace App\Models;

class Verification extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'verification';

    protected $casts = [
        'expiresAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    protected $hidden = [
        'value',
    ];
}
