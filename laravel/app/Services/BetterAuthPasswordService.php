<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\IntegrationException;
use Symfony\Component\Process\Exception\ProcessFailedException;
use Symfony\Component\Process\Process;

class BetterAuthPasswordService
{
    public function verify(string $password, ?string $storedHash): bool
    {
        if (
            ! $storedHash
            || ! preg_match('/\A([a-f0-9]{32}):([a-f0-9]{128})\z/i', $storedHash, $matches)
        ) {
            return false;
        }

        return hash_equals(strtolower($matches[2]), $this->derive($password, strtolower($matches[1])));
    }

    public function hash(string $password): string
    {
        $salt = bin2hex(random_bytes(16));

        return $salt.':'.$this->derive($password, $salt);
    }

    private function derive(string $password, string $salt): string
    {
        $binary = config('services.m1.scrypt_node_binary', 'node');
        if (! is_string($binary) || $binary === '') {
            throw new IntegrationException(
                'Runtime Node.js untuk verifikasi password belum dikonfigurasi.',
                'BETTER_AUTH_SCRYPT_NOT_CONFIGURED'
            );
        }

        $process = new Process([
            $binary,
            base_path('scripts/better-auth-scrypt.cjs'),
        ]);
        $process->setInput(json_encode([
            'password' => $password,
            'salt' => $salt,
        ], JSON_THROW_ON_ERROR));
        $process->setTimeout(10);

        try {
            $process->mustRun();
        } catch (ProcessFailedException $exception) {
            throw new IntegrationException(
                'Verifier scrypt Better Auth gagal dijalankan.',
                'BETTER_AUTH_SCRYPT_FAILED'
            );
        }

        $derived = trim($process->getOutput());
        if (! preg_match('/\A[a-f0-9]{128}\z/i', $derived)) {
            throw new IntegrationException(
                'Verifier scrypt Better Auth menghasilkan output tidak valid.',
                'BETTER_AUTH_SCRYPT_INVALID_OUTPUT'
            );
        }

        return strtolower($derived);
    }
}
