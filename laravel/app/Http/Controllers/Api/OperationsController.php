<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\OrderLifecycleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OperationsController extends Controller
{
    public function health(): JsonResponse
    {
        $databaseConfigured = is_string(config('database.connections.mysql.host'))
            && config('database.connections.mysql.host') !== '';
        $biteshipConfigured = filled(config('services.biteship.api_key'))
            && filled(config('services.biteship.origin_postal_code'));

        return response()->json([
            'status' => 'ok',
            'service' => 'm1-footwear',
            'stage' => 'laravel-api-migration',
            'workerMode' => config('services.m1.worker_mode', 'VPS_WORKER'),
            'reservationTtlMinutes' => (int) config('services.m1.stock_reservation_ttl_minutes', 30),
            'integrations' => [
                'database' => $databaseConfigured,
                'auth' => $databaseConfigured && filled(config('services.m1.better_auth_secret')),
                'biteship' => $biteshipConfigured,
                'midtrans' => filled(config('services.midtrans.server_key'))
                    && filled(config('services.midtrans.client_key')),
                'email' => filled(config('services.resend.key'))
                    && filled(config('services.resend.from')),
            ],
            'timestamp' => now()->toISOString(),
        ])->header('Cache-Control', 'no-store');
    }

    public function releaseExpiredReservations(
        Request $request,
        OrderLifecycleService $orders
    ): JsonResponse {
        $expectedSecret = config('services.m1.cron_secret');
        $authorization = $request->header('Authorization');
        $provided = is_string($authorization) && str_starts_with($authorization, 'Bearer ')
            ? trim(substr($authorization, 7))
            : '';

        if (
            ! is_string($expectedSecret)
            || strlen($expectedSecret) < 16
            || $provided === ''
            || ! hash_equals($expectedSecret, $provided)
        ) {
            return response()->json([
                'error' => 'Akses ditolak.',
                'code' => 'UNAUTHORIZED_CRON',
            ], 401);
        }

        $result = $orders->runReleaseExpiredReservations('VERCEL_CRON');
        if (($result['skipped'] ?? false) === true) {
            return response()->json([
                'error' => $result['reason'] ?? 'Database belum dikonfigurasi.',
                'code' => 'DATABASE_NOT_CONFIGURED',
            ], 503);
        }

        return response()->json($result, $result['status'] === 'SUCCEEDED' ? 200 : 500)
            ->header('Cache-Control', 'no-store');
    }
}
