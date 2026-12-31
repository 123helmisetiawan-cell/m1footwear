<?php

namespace Tests\Unit;

use App\Services\BetterAuthPasswordService;
use Tests\TestCase;

class BetterAuthPasswordServiceTest extends TestCase
{
    public function test_legacy_better_auth_hash_is_verified_with_native_node_scrypt(): void
    {
        config(['services.m1.scrypt_node_binary' => 'node']);

        $service = new BetterAuthPasswordService;
        $storedHash = '0123456789abcdef0123456789abcdef:fea72ebb45f30b2e7d5a79fa59961c58f9e9f331683f94c47fb2480c162881375ad53c24456c92f8d37c7cea9c113bbf89d3ec640d037e933ba2ae53920f828d';

        self::assertTrue($service->verify('M1-Test-password', $storedHash));
        self::assertFalse($service->verify('incorrect-password', $storedHash));
        self::assertFalse($service->verify('M1-Test-password', 'malformed'));
    }

    public function test_generated_password_hash_keeps_the_better_auth_storage_format(): void
    {
        config(['services.m1.scrypt_node_binary' => 'node']);

        $service = new BetterAuthPasswordService;
        $storedHash = $service->hash('M1-Test-password');

        self::assertMatchesRegularExpression('/\A[a-f0-9]{32}:[a-f0-9]{128}\z/', $storedHash);
        self::assertTrue($service->verify('M1-Test-password', $storedHash));
    }
}
