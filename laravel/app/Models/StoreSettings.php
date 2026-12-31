<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StoreSettings extends M1Model
{
    protected $table = 'store_settings';

    protected $casts = [
        'socialLinks' => 'array',
        'taxEnabled' => 'boolean',
        'taxRatePercent' => 'integer',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    protected $attributes = [
        'id' => 'singleton',
    ];

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updatedById', 'id');
    }
}
