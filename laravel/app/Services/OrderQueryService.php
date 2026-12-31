<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Order;

final class OrderQueryService
{
    public const STATUS_LABELS = [
        'MENUNGGU_PEMBAYARAN' => 'Menunggu Pembayaran',
        'DIBAYAR' => 'Dibayar',
        'DIPROSES' => 'Diproses',
        'DIKIRIM' => 'Dikirim',
        'SELESAI' => 'Selesai',
        'DIBATALKAN' => 'Dibatalkan',
        'KEDALUWARSA' => 'Kedaluwarsa',
    ];

    /**
     * @return array<string, mixed>
     */
    public function getAuthorizedDetail(
        string $orderNumber,
        ?string $actorUserId = null,
        ?string $actorRole = null,
        ?string $guestToken = null
    ): array {
        $order = Order::query()
            ->where('orderNumber', $orderNumber)
            ->with([
                'items.review:id,orderItemId,rating,status',
                'items.variant:id,productId',
                'statusHistory' => static fn ($query) => $query->orderBy('createdAt'),
                'payments' => static fn ($query) => $query->orderByDesc('createdAt')->limit(1),
                'shipment',
                'returnRequests' => static fn ($query) => $query->orderByDesc('createdAt'),
            ])
            ->first();

        if (! $order) {
            return ['found' => false, 'authorized' => false];
        }

        $secret = config('services.m1.token_hash_secret')
            ?: config('services.m1.better_auth_secret');
        $guestTokenValid = OrderAccessService::verifyGuestToken(
            $guestToken,
            $order->guestAccessTokenHash,
            $order->guestAccessTokenExpiresAt,
            is_string($secret) ? $secret : null
        );
        $authorized = OrderAccessService::canAccessOrder(
            $actorUserId,
            $actorRole,
            $order->userId,
            $guestTokenValid
        );

        if (! $authorized) {
            return ['found' => true, 'authorized' => false];
        }

        return [
            'found' => true,
            'authorized' => true,
            'order' => $order,
            'isGuestView' => $guestTokenValid && $actorUserId === null,
        ];
    }
}
