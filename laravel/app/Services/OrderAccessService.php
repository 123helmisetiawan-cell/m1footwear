<?php

declare(strict_types=1);

namespace App\Services;

use DateTimeImmutable;
use DateTimeInterface;

final class OrderAccessService
{
    public static function verifyGuestToken(
        ?string $rawToken,
        ?string $storedHash,
        ?DateTimeInterface $expiresAt,
        ?string $secret
    ): bool {
        if (! $rawToken || ! $storedHash || ! $secret || strlen($secret) < 16) {
            return false;
        }
        if ($expiresAt && DateTimeImmutable::createFromInterface($expiresAt) < new DateTimeImmutable) {
            return false;
        }

        return hash_equals(hash_hmac('sha256', $rawToken, $secret), $storedHash);
    }

    public static function canAccessOrder(
        ?string $actorUserId,
        ?string $actorRole,
        ?string $orderUserId,
        bool $validGuestToken
    ): bool {
        if ($validGuestToken) {
            return true;
        }
        if (! $actorUserId) {
            return false;
        }
        if (in_array($actorRole, ['ADMIN', 'SUPER_ADMIN'], true)) {
            return true;
        }

        return $orderUserId !== null && $actorUserId === $orderUserId;
    }

    public static function canSubmitReturnRequest(string $orderStatus): bool
    {
        return in_array($orderStatus, ['SELESAI', 'DIKIRIM'], true);
    }

    public static function canSubmitVerifiedReview(
        string $orderStatus,
        ?string $orderUserId,
        ?string $actorUserId,
        bool $alreadyReviewed
    ): bool {
        return $orderStatus === 'SELESAI'
            && $actorUserId !== null
            && $orderUserId === $actorUserId
            && ! $alreadyReviewed;
    }
}
