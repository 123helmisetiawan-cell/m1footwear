<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\BusinessException;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\PaymentWebhookEvent;
use App\Models\Voucher;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

final class PaymentWebhookService
{
    /**
     * @return array{statusCode: int, body: array<string, mixed>}
     */
    public function processMidtransWebhook(mixed $rawBody): array
    {
        $serverKey = config('services.midtrans.server_key');
        if (! is_string($serverKey) || $serverKey === '') {
            return [
                'statusCode' => 503,
                'body' => [
                    'error' => 'MIDTRANS_SERVER_KEY belum dikonfigurasi.',
                    'code' => 'MIDTRANS_NOT_CONFIGURED',
                ],
            ];
        }
        if (! in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true)) {
            return [
                'statusCode' => 503,
                'body' => [
                    'error' => 'Webhook pembayaran membutuhkan database MySQL/MariaDB.',
                    'code' => 'UNSUPPORTED_DATABASE_DRIVER',
                ],
            ];
        }

        $payload = $this->validatePayload($rawBody);
        if ($payload === null) {
            return [
                'statusCode' => 400,
                'body' => [
                    'error' => 'Payload webhook Midtrans tidak valid.',
                    'code' => 'INVALID_PAYLOAD',
                ],
            ];
        }

        $signatureValid = MidtransService::verifySignature($payload, $serverKey);
        $idempotencyKey = MidtransService::idempotencyKey($payload);
        $payloadHash = hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR));

        $existingEvent = PaymentWebhookEvent::query()
            ->where('idempotencyKey', $idempotencyKey)
            ->first(['id']);
        if ($existingEvent) {
            return [
                'statusCode' => 200,
                'body' => ['status' => 'ignored_duplicate', 'idempotencyKey' => $idempotencyKey],
            ];
        }

        try {
            $event = PaymentWebhookEvent::forceCreate([
                'provider' => 'MIDTRANS',
                'idempotencyKey' => $idempotencyKey,
                'eventType' => 'payment.'.$payload['transaction_status'],
                'orderNumber' => $payload['order_id'],
                'transactionStatus' => $payload['transaction_status'],
                'signatureVerified' => $signatureValid,
                'payloadHash' => $payloadHash,
                'payload' => $payload,
                'processingStatus' => 'RECEIVED',
            ]);
        } catch (QueryException $exception) {
            $duplicate = PaymentWebhookEvent::query()
                ->where('idempotencyKey', $idempotencyKey)
                ->first(['id']);
            if (! $duplicate) {
                throw $exception;
            }

            return [
                'statusCode' => 200,
                'body' => ['status' => 'ignored_duplicate', 'idempotencyKey' => $idempotencyKey],
            ];
        }

        if (! $signatureValid) {
            $event->forceFill([
                'processingStatus' => 'FAILED',
                'errorMessage' => 'Signature SHA-512 Midtrans tidak valid.',
                'processedAt' => now(),
            ])->save();

            return [
                'statusCode' => 401,
                'body' => ['error' => 'Signature tidak valid.', 'code' => 'INVALID_SIGNATURE'],
            ];
        }

        $mappedStatus = MidtransService::mapStatus(
            $payload['transaction_status'],
            $payload['fraud_status'] ?? null
        );

        try {
            DB::transaction(function () use ($payload, $mappedStatus, $event): void {
                $order = Order::query()
                    ->where('orderNumber', $payload['order_id'])
                    ->lockForUpdate()
                    ->with([
                        'items' => static fn ($query) => $query->orderBy('variantId'),
                        'reservations',
                        'voucherRedemption',
                    ])
                    ->first();

                if (! $order) {
                    throw new BusinessException(
                        "Order {$payload['order_id']} tidak ditemukan.",
                        'ORDER_NOT_FOUND',
                        404
                    );
                }

                $payment = Payment::query()
                    ->where('providerOrderId', $order->orderNumber)
                    ->lockForUpdate()
                    ->firstOrFail();
                $paid = MidtransService::isPaidStatus($mappedStatus);
                $payment->forceFill([
                    'transactionId' => $payload['transaction_id'] ?? $payment->transactionId,
                    'paymentType' => $payload['payment_type'] ?? $payment->paymentType,
                    'status' => $mappedStatus,
                    'paidAt' => $paid ? now() : $payment->paidAt,
                    'rawMeta' => $payload,
                ])->save();

                $currentStatus = $order->status;
                if ($paid && $currentStatus === 'MENUNGGU_PEMBAYARAN') {
                    foreach ($order->reservations as $reservation) {
                        if ($reservation->status !== 'ACTIVE') {
                            continue;
                        }

                        $inventory = $this->lockInventory($reservation->variantId);
                        if ($inventory->reservedQty < $reservation->quantity
                            || $inventory->onHandQty < $reservation->quantity) {
                            throw new BusinessException(
                                "Stok reservasi tidak konsisten untuk varian {$reservation->variantId}.",
                                'INVENTORY_RESERVATION_INCONSISTENT',
                                409
                            );
                        }

                        $inventory->forceFill([
                            'onHandQty' => $inventory->onHandQty - $reservation->quantity,
                            'reservedQty' => $inventory->reservedQty - $reservation->quantity,
                            'version' => $inventory->version + 1,
                        ])->save();
                        $reservation->forceFill([
                            'status' => 'CONSUMED',
                            'consumedAt' => now(),
                        ])->save();
                        InventoryMovement::forceCreate([
                            'variantId' => $reservation->variantId,
                            'type' => 'SALE',
                            'quantityDelta' => 0,
                            'balanceAfter' => $inventory->onHandQty - $inventory->reservedQty,
                            'reason' => "Pembayaran diterima untuk {$order->orderNumber}",
                            'referenceType' => 'ORDER',
                            'referenceId' => $order->id,
                        ]);
                    }

                    if ($order->voucherRedemption) {
                        $order->voucherRedemption->forceFill(['status' => 'APPLIED'])->save();
                    }

                    $order->forceFill(['status' => 'DIBAYAR', 'paidAt' => now()])->save();
                    $this->recordStatusChange(
                        $order,
                        'MENUNGGU_PEMBAYARAN',
                        'DIBAYAR',
                        "Webhook Midtrans ({$payload['transaction_status']})."
                    );
                } elseif ($paid && $currentStatus === 'KEDALUWARSA') {
                    $stockStillAvailable = true;
                    $inventories = [];

                    foreach ($order->items as $item) {
                        if (! $item->variantId) {
                            $stockStillAvailable = false;
                            break;
                        }

                        $inventory = $this->lockInventory($item->variantId);
                        if ($inventory->onHandQty - $inventory->reservedQty < $item->quantity) {
                            $stockStillAvailable = false;
                            break;
                        }
                        $inventories[$item->variantId] = $inventory;
                    }

                    $action = OrderStateMachine::resolveLatePaymentAction($stockStillAvailable);
                    if ($action['reconciliationStatus'] === 'DIPROSES_SETELAH_KEDALUWARSA') {
                        foreach ($order->items as $item) {
                            $inventory = $inventories[$item->variantId];
                            $inventory->forceFill([
                                'onHandQty' => $inventory->onHandQty - $item->quantity,
                                'version' => $inventory->version + 1,
                            ])->save();
                            InventoryMovement::forceCreate([
                                'variantId' => $item->variantId,
                                'type' => 'SALE',
                                'quantityDelta' => -$item->quantity,
                                'balanceAfter' => $inventory->onHandQty - $inventory->reservedQty,
                                'reason' => "Rekonsiliasi pembayaran terlambat {$order->orderNumber}",
                                'referenceType' => 'ORDER',
                                'referenceId' => $order->id,
                            ]);
                        }

                        $order->forceFill([
                            'status' => 'DIBAYAR',
                            'paidAt' => now(),
                            'paymentReconciliationStatus' => 'DIPROSES_SETELAH_KEDALUWARSA',
                        ])->save();
                        $this->recordStatusChange(
                            $order,
                            'KEDALUWARSA',
                            'DIBAYAR',
                            'Pembayaran masuk setelah kedaluwarsa; stok masih tersedia sehingga pesanan diproses.'
                        );
                    } else {
                        $order->forceFill([
                            'paidAt' => now(),
                            'paymentReconciliationStatus' => 'PERLU_REFUND',
                        ])->save();
                        $this->recordStatusChange(
                            $order,
                            'KEDALUWARSA',
                            'KEDALUWARSA',
                            'Pembayaran masuk setelah kedaluwarsa namun stok habis; ditandai PERLU_REFUND.'
                        );
                    }
                } elseif (
                    in_array($mappedStatus, ['EXPIRE', 'CANCEL'], true)
                    && $currentStatus === 'MENUNGGU_PEMBAYARAN'
                ) {
                    $nextStatus = $mappedStatus === 'EXPIRE' ? 'KEDALUWARSA' : 'DIBATALKAN';
                    if (OrderStateMachine::canTransition($currentStatus, $nextStatus, 'WEBHOOK')) {
                        foreach ($order->reservations as $reservation) {
                            if ($reservation->status !== 'ACTIVE') {
                                continue;
                            }

                            $inventory = $this->lockInventory($reservation->variantId);
                            if ($inventory->reservedQty < $reservation->quantity) {
                                throw new BusinessException(
                                    "Stok reservasi tidak konsisten untuk varian {$reservation->variantId}.",
                                    'INVENTORY_RESERVATION_INCONSISTENT',
                                    409
                                );
                            }

                            $inventory->forceFill([
                                'reservedQty' => $inventory->reservedQty - $reservation->quantity,
                                'version' => $inventory->version + 1,
                            ])->save();
                            $reservation->forceFill([
                                'status' => $nextStatus === 'KEDALUWARSA' ? 'EXPIRED' : 'RELEASED',
                                'releasedAt' => now(),
                            ])->save();
                            InventoryMovement::forceCreate([
                                'variantId' => $reservation->variantId,
                                'type' => 'RELEASE',
                                'quantityDelta' => $reservation->quantity,
                                'balanceAfter' => $inventory->onHandQty - $inventory->reservedQty,
                                'reason' => "Pelepasan stok webhook {$payload['transaction_status']} untuk {$order->orderNumber}",
                                'referenceType' => 'ORDER',
                                'referenceId' => $order->id,
                            ]);
                        }

                        $redemption = $order->voucherRedemption;
                        if ($redemption && $redemption->status === 'RESERVED') {
                            $redemption->forceFill(['status' => 'RELEASED'])->save();
                            Voucher::query()
                                ->whereKey($redemption->voucherId)
                                ->where('usedCount', '>', 0)
                                ->decrement('usedCount');
                        }

                        $order->forceFill([
                            'status' => $nextStatus,
                            'cancelledAt' => $nextStatus === 'DIBATALKAN' ? now() : $order->cancelledAt,
                        ])->save();
                        $this->recordStatusChange(
                            $order,
                            $currentStatus,
                            $nextStatus,
                            "Webhook Midtrans ({$payload['transaction_status']})."
                        );
                    }
                }

                $event->forceFill([
                    'processingStatus' => 'PROCESSED',
                    'processedAt' => now(),
                ])->save();
            });
        } catch (\Throwable $exception) {
            $event->forceFill([
                'processingStatus' => 'FAILED',
                'errorMessage' => mb_substr($exception->getMessage(), 0, 1000),
                'processedAt' => now(),
            ])->save();

            throw $exception;
        }

        return [
            'statusCode' => 200,
            'body' => ['status' => 'processed', 'idempotencyKey' => $idempotencyKey],
        ];
    }

    private function validatePayload(mixed $rawBody): ?array
    {
        if (! is_array($rawBody)) {
            return null;
        }

        $required = [
            'order_id',
            'status_code',
            'gross_amount',
            'signature_key',
            'transaction_status',
        ];
        foreach ($required as $key) {
            if (! is_string($rawBody[$key] ?? null) || $rawBody[$key] === '') {
                return null;
            }
        }
        foreach (['fraud_status', 'transaction_id', 'payment_type', 'transaction_time', 'settlement_time'] as $key) {
            if (array_key_exists($key, $rawBody) && ! is_string($rawBody[$key])) {
                return null;
            }
        }

        return array_intersect_key($rawBody, array_flip([
            ...$required,
            'fraud_status',
            'transaction_id',
            'payment_type',
            'transaction_time',
            'settlement_time',
        ]));
    }

    private function lockInventory(string $variantId): Inventory
    {
        $inventory = Inventory::query()
            ->where('variantId', $variantId)
            ->lockForUpdate()
            ->first();

        if (! $inventory) {
            throw new BusinessException(
                "Data stok untuk varian {$variantId} tidak ditemukan.",
                'INVENTORY_MISSING',
                409
            );
        }

        return $inventory;
    }

    private function recordStatusChange(
        Order $order,
        string $fromStatus,
        string $toStatus,
        string $reason
    ): void {
        OrderStatusHistory::forceCreate([
            'orderId' => $order->id,
            'fromStatus' => $fromStatus,
            'toStatus' => $toStatus,
            'reason' => $reason,
            'source' => 'WEBHOOK',
        ]);
    }
}
