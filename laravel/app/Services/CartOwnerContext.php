<?php

declare(strict_types=1);

namespace App\Services;

use Symfony\Component\HttpFoundation\Cookie;

final class CartOwnerContext
{
    public function __construct(
        public readonly ?CartOwner $owner,
        public readonly ?string $userId,
        public readonly ?string $guestTokenHash,
        public readonly ?Cookie $cookie = null
    ) {}
}
