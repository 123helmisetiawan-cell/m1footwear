<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Exceptions\BusinessException;
use App\Exceptions\IntegrationException;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\User;
use App\Services\OrderLifecycleService;
use App\Services\OrderQueryService;
use App\Services\ShippingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->attributes->get('better_auth.user');
        abort_unless($user instanceof User, 401, 'Autentikasi diperlukan.');

        $orders = Order::query()
            ->where('userId', $user->getKey())
            ->withCount('items')
            ->orderByDesc('createdAt')
            ->get([
                'id',
                'orderNumber',
                'status',
                'paymentReconciliationStatus',
                'totalIdr',
                'createdAt',
                'paymentExpiresAt',
            ])
            ->map(static fn (Order $order): array => [
                'id' => $order->id,
                'orderNumber' => $order->orderNumber,
                'status' => $order->status,
                'paymentReconciliationStatus' => $order->paymentReconciliationStatus,
                'totalIdr' => $order->totalIdr,
                'createdAt' => $order->createdAt?->toISOString(),
                'paymentExpiresAt' => $order->paymentExpiresAt?->toISOString(),
                '_count' => ['items' => (int) $order->items_count],
            ])->all();

        return response()->json(['orders' => $orders])->header('Cache-Control', 'no-store');
    }

    public function show(
        Request $request,
        string $orderNumber,
        OrderQueryService $orders,
        ShippingService $shipping
    ): JsonResponse {
        $user = $request->attributes->get('better_auth.user');
        $role = $user instanceof User ? ($user->role?->key ?? $user->roleKey) : null;
        $result = $orders->getAuthorizedDetail(
            $orderNumber,
            $user instanceof User ? (string) $user->getKey() : null,
            $role,
            $request->query('token')
        );

        if (! $result['found']) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.', 'code' => 'ORDER_NOT_FOUND'], 404);
        }
        if (! $result['authorized']) {
            return response()->json([
                'error' => 'Anda tidak memiliki izin mengakses pesanan ini.',
                'code' => 'FORBIDDEN',
            ], $user instanceof User ? 403 : 401);
        }

        /** @var Order $order */
        $order = $result['order'];
        $order->makeHidden(['guestAccessTokenHash']);
        $liveTracking = null;
        $shipment = $order->shipment;
        if (
            $shipment?->waybillNumber
            && $shipment->courierCode
            && config('services.biteship.api_key')
        ) {
            try {
                $liveTracking = $shipping->fetchTracking(
                    $shipment->waybillNumber,
                    $shipment->courierCode
                );
            } catch (IntegrationException $exception) {
                Log::warning('Pelacakan Biteship sementara tidak tersedia.', [
                    'orderNumber' => $order->orderNumber,
                    'code' => $exception->errorCode,
                ]);
            }
        }

        return response()->json([
            'order' => $order,
            'isGuestView' => $result['isGuestView'],
            'liveTracking' => $liveTracking,
        ])->header('Cache-Control', 'no-store');
    }

    public function cancel(
        Request $request,
        string $orderNumber,
        OrderQueryService $orders,
        OrderLifecycleService $lifecycle
    ): JsonResponse {
        $user = $request->attributes->get('better_auth.user');
        $role = $user instanceof User ? ($user->role?->key ?? $user->roleKey) : null;
        $result = $orders->getAuthorizedDetail(
            $orderNumber,
            $user instanceof User ? (string) $user->getKey() : null,
            $role,
            $request->query('token')
        );

        if (! $result['found']) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.', 'code' => 'ORDER_NOT_FOUND'], 404);
        }
        if (! $result['authorized']) {
            return response()->json([
                'error' => 'Anda tidak memiliki izin membatalkan pesanan ini.',
                'code' => 'FORBIDDEN',
            ], $user instanceof User ? 403 : 401);
        }

        try {
            return response()->json([
                'status' => $lifecycle->cancelByCustomer(
                    (string) $result['order']->getKey(),
                    $user instanceof User ? (string) $user->getKey() : null
                ),
            ]);
        } catch (BusinessException $exception) {
            return response()->json([
                'error' => $exception->getMessage(),
                'code' => $exception->errorCode,
            ], $exception->statusCode);
        }
    }
}
