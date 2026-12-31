<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\LegacyPermissionService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireLegacyPermission
{
    public function __construct(private readonly LegacyPermissionService $permissions) {}

    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->attributes->get('better_auth.user');
        if (! $user instanceof User) {
            return response()->json([
                'code' => 'UNAUTHORIZED',
                'message' => 'Autentikasi diperlukan.',
            ], 401);
        }

        if (! $this->permissions->allows($user, $permission)) {
            return response()->json([
                'code' => 'FORBIDDEN',
                'message' => 'Anda tidak memiliki izin untuk aksi ini.',
            ], 403);
        }

        return $next($request);
    }
}
