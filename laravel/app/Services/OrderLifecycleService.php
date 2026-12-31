<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\BusinessException;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\JobExecutionLog;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Voucher;
use Illuminate\Support\Facades\DB;

final class OrderLifecycleService
{
    public function cancelByCustomer(string $orderId, ?string $actorUserId = null): string
    {
        if (! in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true)) {
            throw new BusinessException(
                'Pembatalan pesanan membutuhkan database MySQL/MariaDB.',
                'UNSUPPORTED_DATABASE_DRIVER',
                503
            );
        }

        return DB::transaction(function () use ($orderId, $actorUserId): string {
            $order = Order::query()
                ->whereKey($orderId)
                ->lockForUpdate()
                ->with([
                    'reservations' => static fn ($query) => $query->where('status', 'ACTIVE'),
                    'voucherRedemption',
                ])
                ->first();

            if (! $order) {
                throw new BusinessException('Pesanan tidak ditemukan.', 'ORDER_NOT_FOUND', 404);
            }
            if (! OrderStateMachine::canTransition($order->status, 'DIBATALKAN', 'CUSTOMER')) {
                throw new BusinessException(
                    "Pesanan berstatus {$order->status} tidak dapat dibatalkan oleh pembeli.",
                    'INVALID_TRANSITION',
                    409
                );
            }

            foreach ($order->reservations as $reservation) {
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
                $reservation->forceFill(['status' => 'RELEASED', 'releasedAt' => now()])->save();
                InventoryMovement::forceCreate([
                    'variantId' => $reservation->variantId,
                    'type' => 'RELEASE',
                    'quantityDelta' => $reservation->quantity,
                    'balanceAfter' => $inventory->onHandQty - $inventory->reservedQty,
                    'reason' => "Pembatalan pesanan oleh pembeli ({$order->orderNumber})",
                    'referenceType' => 'ORDER',
                    'referenceId' => $order->id,
                    'actorId' => $actorUserId,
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

            $order->forceFill(['status' => 'DIBATALKAN', 'cancelledAt' => now()])->save();
            OrderStatusHistory::forceCreate([
                'orderId' => $order->id,
                'fromStatus' => 'MENUNGGU_PEMBAYARAN',
                'toStatus' => 'DIBATALKAN',
                'reason' => 'Dibatalkan oleh pembeli.',
                'source' => 'CUSTOMER',
                'actorId' => $actorUserId,
            ]);

            return $order->status;
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function runReleaseExpiredReservations(string $runnerMode): array
    {
        $driver = config('database.default');
        if (! in_array($driver, ['mysql', 'mariadb'], true)
            || ! in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true)) {
            return [
                'jobName' => 'release_expired_reservations',
                'runnerMode' => $runnerMode,
                'status' => 'SUCCEEDED',
                'processedCount' => 0,
                'skipped' => true,
                'reason' => 'Database MySQL belum dikonfigurasi.',
            ];
        }

        $jobName = 'release_expired_reservations';
        $execution = JobExecutionLog::forceCreate([
            'jobName' => $jobName,
            'runnerMode' => $runnerMode,
            'status' => 'RUNNING',
        ]);

        try {
            $expiredOrders = Order::query()
                ->where('status', 'MENUNGGU_PEMBAYARAN')
                ->where('paymentExpiresAt', '<=', now())
                ->orderBy('paymentExpiresAt')
                ->limit(100)
                ->get(['id', 'orderNumber']);
            $processedCount = 0;

            foreach ($expiredOrders as $target) {
                $processed = DB::transaction(function () use ($target): bool {
                    $order = Order::query()
                        ->whereKey($target->id)
                        ->lockForUpdate()
                        ->with([
                            'reservations' => static fn ($query) => $query->where('status', 'ACTIVE'),
                            'voucherRedemption',
                        ])
                        ->first();

                    if (! $order || $order->status !== 'MENUNGGU_PEMBAYARAN') {
                        return false;
                    }

                    foreach ($order->reservations as $reservation) {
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
                            'status' => 'EXPIRED',
                            'releasedAt' => now(),
                        ])->save();
                        InventoryMovement::forceCreate([
                            'variantId' => $reservation->variantId,
                            'type' => 'RELEASE',
                            'quantityDelta' => $reservation->quantity,
                            'balanceAfter' => $inventory->onHandQty - $inventory->reservedQty,
                            'reason' => "Reservasi kedaluwarsa otomatis ({$order->orderNumber})",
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

                    $order->forceFill(['status' => 'KEDALUWARSA'])->save();
                    OrderStatusHistory::forceCreate([
                        'orderId' => $order->id,
                        'fromStatus' => 'MENUNGGU_PEMBAYARAN',
                        'toStatus' => 'KEDALUWARSA',
                        'reason' => 'Melewati batas waktu pembayaran; reservasi stok dilepas.',
                        'source' => 'SYSTEM',
                    ]);

                    return true;
                });

                if ($processed) {
                    $processedCount++;
                }
            }

            $execution->forceFill([
                'status' => 'SUCCEEDED',
                'finishedAt' => now(),
                'processedCount' => $processedCount,
            ])->save();

            return [
                'jobName' => $jobName,
                'runnerMode' => $runnerMode,
                'status' => 'SUCCEEDED',
                'processedCount' => $processedCount,
            ];
        } catch (\Throwable $exception) {
            $execution->forceFill([
                'status' => 'FAILED',
                'finishedAt' => now(),
                'errorMessage' => mb_substr($exception->getMessage(), 0, 1000),
            ])->save();

            return [
                'jobName' => $jobName,
                'runnerMode' => $runnerMode,
                'status' => 'FAILED',
                'processedCount' => 0,
                'reason' => $exception->getMessage(),
            ];
        }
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
}
