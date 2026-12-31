<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Permission extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'permission';

    public const UPDATED_AT = null;

    protected $casts = [
        'createdAt' => 'datetime',
    ];

    public function roles(): HasMany
    {
        return $this->hasMany(RolePermission::class, 'permissionId', 'id');
    }
}
