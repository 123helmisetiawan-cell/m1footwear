<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\BusinessException;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;

final class CartOwnerResolver
{
    private const COOKIE_NAME = 'm1_cart_token';

    public function resolve(Request $request, bool $createGuestCookie = false): CartOwnerContext
    {
        $user = $request->attributes->get('better_auth.user');
        if ($user instanceof User) {
            return new CartOwnerContext(
                CartOwner::user((string) $user->getKey()),
                (string) $user->getKey(),
                $this->hashGuestToken($request->cookie(self::COOKIE_NAME))
            );
        }

        $rawToken = $request->cookie(self::COOKIE_NAME);
        $tokenHash = $this->hashGuestToken($rawToken);
        if ($tokenHash !== null) {
            return new CartOwnerContext(CartOwner::guest($tokenHash), null, $tokenHash);
        }
        if (! $createGuestCookie) {
            return new CartOwnerContext(null, null, null);
        }

        $secret = $this->tokenSecret();
        if ($secret === null) {
            throw new BusinessException(
                'TOKEN_HASH_SECRET belum dikonfigurasi untuk keranjang tamu.',
                'TOKEN_SECRET_MISSING',
                503
            );
        }

        $rawToken = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $tokenHash = hash_hmac('sha256', $rawToken, $secret);
        $cookie = Cookie::make(
            self::COOKIE_NAME,
            $rawToken,
            60 * 24 * 30,
            '/',
            null,
            app()->environment('production'),
            true,
            false,
            'lax'
        );

        return new CartOwnerContext(CartOwner::guest($tokenHash), null, $tokenHash, $cookie);
    }

    public function clearGuestCookie(): Cookie
    {
        return Cookie::forget(self::COOKIE_NAME, '/');
    }

    private function hashGuestToken(mixed $rawToken): ?string
    {
        $secret = $this->tokenSecret();
        if (! is_string($rawToken) || $rawToken === '' || $secret === null) {
            return null;
        }

        return hash_hmac('sha256', $rawToken, $secret);
    }

    private function tokenSecret(): ?string
    {
        $secret = config('services.m1.token_hash_secret')
            ?: config('services.m1.better_auth_secret');

        return is_string($secret) && strlen($secret) >= 16 ? $secret : null;
    }
}
