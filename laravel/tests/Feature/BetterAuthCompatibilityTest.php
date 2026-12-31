<?php

namespace Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class BetterAuthCompatibilityTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
            'services.m1.better_auth_secret' => str_repeat('a', 32),
            'services.m1.scrypt_node_binary' => 'node',
            'app.url' => 'http://localhost',
        ]);
        DB::purge('sqlite');
        DB::setDefaultConnection('sqlite');

        Schema::connection('sqlite')->create('user', static function (Blueprint $table): void {
            $table->string('id')->primary();
            $table->string('name');
            $table->string('email')->unique();
            $table->boolean('emailVerified')->default(false);
            $table->text('image')->nullable();
            $table->string('phone')->nullable();
            $table->string('roleKey')->default('CUSTOMER');
            $table->string('roleId')->nullable();
            $table->boolean('marketingConsent')->default(false);
            $table->boolean('analyticsConsent')->default(false);
            $table->boolean('banned')->default(false);
            $table->text('bannedReason')->nullable();
            $table->dateTime('deletedAt')->nullable();
            $table->dateTime('createdAt');
            $table->dateTime('updatedAt');
        });
        Schema::connection('sqlite')->create('account', static function (Blueprint $table): void {
            $table->string('id')->primary();
            $table->string('accountId');
            $table->string('providerId');
            $table->string('userId');
            $table->text('password')->nullable();
            $table->dateTime('createdAt');
            $table->dateTime('updatedAt');
            $table->unique(['providerId', 'accountId']);
        });
        Schema::connection('sqlite')->create('session', static function (Blueprint $table): void {
            $table->string('id')->primary();
            $table->dateTime('expiresAt');
            $table->string('token')->unique();
            $table->dateTime('createdAt');
            $table->dateTime('updatedAt');
            $table->string('ipAddress')->nullable();
            $table->text('userAgent')->nullable();
            $table->string('userId');
        });
        Schema::connection('sqlite')->create('verification', static function (Blueprint $table): void {
            $table->string('id')->primary();
            $table->string('identifier');
            $table->text('value');
            $table->dateTime('expiresAt');
            $table->dateTime('createdAt');
            $table->dateTime('updatedAt');
        });
    }

    public function test_registration_login_legacy_session_and_logout_round_trip(): void
    {
        $registration = $this->postJson('/api/auth/sign-up/email', [
            'name' => 'M1 Test User',
            'email' => 'Customer@Example.test',
            'password' => 'M1-Test-password',
        ]);
        $registration->assertOk()
            ->assertJsonPath('user.email', 'customer@example.test');
        self::assertNull($registration->getCookie('better-auth.session_token'));
        $this->assertDatabaseHas('account', ['providerId' => 'credential']);

        $login = $this->postJson('/api/auth/sign-in/email', [
            'email' => 'customer@example.test',
            'password' => 'M1-Test-password',
        ]);
        $login->assertOk();
        $cookie = $login->getCookie('better-auth.session_token', false);
        self::assertNotNull($cookie);
        $this->assertDatabaseCount('session', 1);

        $session = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/auth/get-session');
        $session->assertOk()->assertJsonPath('user.email', 'customer@example.test');

        $logout = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/auth/sign-out');
        $logout->assertOk()->assertJsonPath('success', true);
        $this->assertDatabaseCount('session', 0);
    }

    public function test_invalid_password_does_not_create_a_session(): void
    {
        $this->postJson('/api/auth/sign-up/email', [
            'name' => 'M1 Test User',
            'email' => 'customer@example.test',
            'password' => 'M1-Test-password',
        ])->assertOk();

        $this->postJson('/api/auth/sign-in/email', [
            'email' => 'customer@example.test',
            'password' => 'incorrect-password',
        ])->assertUnauthorized()
            ->assertJsonPath('code', 'INVALID_EMAIL_OR_PASSWORD');

        $this->assertDatabaseCount('session', 0);
    }

    public function test_registration_accepts_a_one_character_name_and_eight_character_password(): void
    {
        $this->postJson('/api/auth/sign-up/email', [
            'name' => 'A',
            'email' => 'customer@example.test',
            'password' => '12345678',
        ])->assertOk()
            ->assertJsonPath('user.name', 'A');

        $this->assertDatabaseHas('user', ['name' => 'A']);

        $userId = DB::table('user')->where('email', 'customer@example.test')->value('id');
        DB::table('verification')->insert([
            'id' => 'verification-id',
            'identifier' => 'reset-password:test-token',
            'value' => $userId,
            'expiresAt' => now()->addHour(),
            'createdAt' => now(),
            'updatedAt' => now(),
        ]);

        $this->postJson('/api/auth/reset-password', [
            'token' => 'test-token',
            'newPassword' => '87654321',
        ])->assertOk()
            ->assertJsonPath('status', true);
    }

    public function test_registration_and_password_reset_reject_passwords_shorter_than_eight_characters(): void
    {
        $this->postJson('/api/auth/sign-up/email', [
            'name' => 'M1 Customer',
            'email' => 'customer@example.test',
            'password' => '1234567',
        ])->assertUnprocessable()
            ->assertJsonPath('code', 'VALIDATION_ERROR')
            ->assertJsonStructure(['errors' => ['password']]);

        $this->postJson('/api/auth/reset-password', [
            'token' => 'unused-token',
            'newPassword' => '1234567',
        ])->assertUnprocessable()
            ->assertJsonPath('code', 'VALIDATION_ERROR')
            ->assertJsonStructure(['errors' => ['newPassword']]);
    }
}
