<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\BetterAuthSessionService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveBetterAuthSession
{
    public function __construct(private readonly BetterAuthSessionService $sessions) {}

    public function handle(Request $request, Closure $next): Response
    {
        $session = $this->sessions->resolveSession($request);
        $user = $session?->user;

        if ($user && ($user->banned || $user->deletedAt !== null)) {
            $user = null;
        }

        $request->attributes->set('better_auth.session', $session);
        $request->attributes->set('better_auth.user', $user);

        return $next($request);
    }
}
