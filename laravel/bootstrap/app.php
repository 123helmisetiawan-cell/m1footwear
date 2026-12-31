<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RequireBetterAuthSession;
use App\Http\Middleware\RequireLegacyPermission;
use App\Http\Middleware\ResolveBetterAuthSession;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->web(append: [
            HandleInertiaRequests::class,
        ]);
        $middleware->encryptCookies(except: [
            'better-auth.session_token',
            '__Secure-better-auth.session_token',
            'm1_cart_token',
        ]);
        $middleware->alias([
            'better-auth.session' => ResolveBetterAuthSession::class,
            'auth.required' => RequireBetterAuthSession::class,
            'permission' => RequireLegacyPermission::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
