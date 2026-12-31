<?php

namespace Tests\Unit;

use App\Services\BetterAuthSessionService;
use Illuminate\Http\Request;
use Tests\TestCase;

class BetterAuthSessionServiceTest extends TestCase
{
    public function test_legacy_cookie_signature_is_accepted_and_tampering_is_rejected(): void
    {
        config(['services.m1.better_auth_secret' => str_repeat('a', 32)]);

        $service = new BetterAuthSessionService;
        $value = $service->signedCookieValue('legacy-session-token');

        self::assertSame(
            'legacy-session-token',
            $service->tokenFromRequest(Request::create('/', 'GET', [], [
                $service->cookieName() => $value,
            ]))
        );
        self::assertNull($service->tokenFromRequest(Request::create('/', 'GET', [], [
            $service->cookieName() => $value.'tampered',
        ])));
        self::assertNull($service->tokenFromRequest(Request::create('/', 'GET')));
    }
}
