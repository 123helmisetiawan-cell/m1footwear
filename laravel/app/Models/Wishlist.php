<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Wishlist extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'wishlist';

    protected $casts = [
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(WishlistItem::class, 'wishlistId', 'id');
    }
}
