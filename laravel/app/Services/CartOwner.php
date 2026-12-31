<?php

declare(strict_types=1);

namespace App\Services;

use InvalidArgumentException;

final class CartOwner
{
    public function __construct(
        public readonly ?string $userId,
        public readonly ?string $sessionTokenHash
    ) {
        if (($userId === null) === ($sessionTokenHash === null)) {
            throw new InvalidArgumentException('Keranjang harus dimiliki akun atau token sesi tamu.');
        }
    }

    public static function user(string $userId): self
    {
        return new self($userId, null);
    }

    public static function guest(string $sessionTokenHash): self
    {
        return new self(null, $sessionTokenHash);
    }
}
