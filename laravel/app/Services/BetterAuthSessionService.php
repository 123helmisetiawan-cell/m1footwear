<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\IntegrationException;
use App\Models\Session as AuthSession;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Str;

class BetterAuthSessionService
{
    private const COOKIE_NAME = 'better-auth.session_token';

    public function cookieName(): string
    {
        return app()->environment('production')
            ? '__Secure-'.self::COOKIE_NAME
            : self::COOKIE_NAME;
    }

    public function signedCookieValue(string $token): string
    {
        return $token.'.'.base64_encode(hash_hmac('sha256', $token, $this->secret(), true));
    }

    public function tokenFromRequest(Request $request): ?string
    {
        $cookie = $request->cookie($this->cookieName());
        if (! is_string($cookie)) {
            return null;
        }

        $separator = strrpos($cookie, '.');
        if ($separator === false) {
            return null;
        }

        $token = substr($cookie, 0, $separator);
        $signature = substr($cookie, $separator + 1);
        if ($token === '' || $signature === '') {
            return null;
        }

        $expected = base64_encode(hash_hmac('sha256', $token, $this->secret(), true));

        return hash_equals($expected, $signature) ? $token : null;
    }

    public function resolveSession(Request $request): ?AuthSession
    {
        $token = $this->tokenFromRequest($request);
        if ($token === null) {
            return null;
        }

        return AuthSession::query()
            ->with(['user.role.permissions.permission'])
            ->where('token', $token)
            ->where('expiresAt', '>', now())
            ->first();
    }

    public function createSession(User $user, Request $request): AuthSession
    {
        $session = new AuthSession;
        $session->setAttribute('token', Str::random(32));
        $session->setAttribute('expiresAt', now()->addDays(7));
        $session->setAttribute('ipAddress', $request->ip());
        $session->setAttribute('userAgent', $request->userAgent());
        $session->setAttribute('userId', $user->getKey());
        $session->setAttribute('createdAt', now());
        $session->setAttribute('updatedAt', now());
        $session->save();

        return $session;
    }

    public function cookie(string $token): \Symfony\Component\HttpFoundation\Cookie
    {
        return Cookie::make(
            $this->cookieName(),
            $this->signedCookieValue($token),
            60 * 24 * 7,
            '/',
            null,
            app()->environment('production'),
            true,
            false,
            'lax'
        );
    }

    public function forgetCookie(): \Symfony\Component\HttpFoundation\Cookie
    {
        return Cookie::forget($this->cookieName(), '/');
    }

    public function revokeSession(Request $request): void
    {
        $token = $this->tokenFromRequest($request);
        if ($token !== null) {
            AuthSession::query()->where('token', $token)->delete();
        }
    }

    private function secret(): string
    {
        $secret = config('services.m1.better_auth_secret');
        if (! is_string($secret) || strlen($secret) < 32) {
            throw new IntegrationException(
                'BETTER_AUTH_SECRET belum dikonfigurasi dengan panjang yang valid.',
                'AUTH_NOT_CONFIGURED'
            );
        }

        return $secret;
    }
}
