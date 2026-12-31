<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'category';

    protected $casts = [
        'displayOrder' => 'integer',
        'isActive' => 'boolean',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'parentId', 'id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Category::class, 'parentId', 'id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'categoryId', 'id');
    }

    public function vouchers(): HasMany
    {
        return $this->hasMany(Voucher::class, 'categoryId', 'id');
    }
}
