<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Voucher extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'voucher';

    protected $casts = [
        'value' => 'integer',
        'maxDiscountIdr' => 'integer',
        'minOrderIdr' => 'integer',
        'globalQuota' => 'integer',
        'usedCount' => 'integer',
        'perUserLimit' => 'integer',
        'startsAt' => 'datetime',
        'endsAt' => 'datetime',
        'isActive' => 'boolean',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'categoryId', 'id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'voucherId', 'id');
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(VoucherRedemption::class, 'voucherId', 'id');
    }
}
