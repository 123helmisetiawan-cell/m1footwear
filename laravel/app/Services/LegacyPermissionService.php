<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\User;

class LegacyPermissionService
{
    private const ROLE_PERMISSIONS = [
        'CUSTOMER' => ['catalog:read', 'order:read_own'],
        'ADMIN' => [
            'catalog:read',
            'catalog:write',
            'inventory:read',
            'inventory:adjust',
            'order:read_own',
            'order:read_all',
            'order:update_status',
            'payment:read_all',
            'shipment:manage',
            'voucher:manage',
            'customer:read',
            'review:moderate',
            'return:manage',
            'report:read',
            'report:export',
            'audit:read',
        ],
        'SUPER_ADMIN' => ['*'],
    ];

    public function allows(User $user, string $permission): bool
    {
        foreach ($user->role?->permissions ?? [] as $rolePermission) {
            if ($rolePermission->permission?->key === $permission) {
                return true;
            }
        }

        $roleKey = $user->role?->key ?? $user->roleKey;
        $fallback = self::ROLE_PERMISSIONS[$roleKey] ?? [];

        return in_array('*', $fallback, true) || in_array($permission, $fallback, true);
    }
}
