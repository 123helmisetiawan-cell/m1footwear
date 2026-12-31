<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Role extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'role';

    protected $casts = [
        'isSystem' => 'boolean',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'roleId', 'id');
    }

    public function permissions(): HasMany
    {
        return $this->hasMany(RolePermission::class, 'roleId', 'id');
    }
}
