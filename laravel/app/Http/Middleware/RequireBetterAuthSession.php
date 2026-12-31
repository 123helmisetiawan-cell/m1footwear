<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireBetterAuthSession
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->attributes->get('better_auth.user')) {
            return response()->json([
                'code' => 'UNAUTHORIZED',
                'message' => 'Autentikasi diperlukan.',
            ], 401);
        }

        return $next($request);
    }
}
