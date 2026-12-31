<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Inventory;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ReturnRequest;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Validator;

class AdminOverviewController extends Controller
{
    private const PAID_STATUSES = ['DIBAYAR', 'DIPROSES', 'DIKIRIM', 'SELESAI'];

    private const ORDER_STATUSES = [
        'MENUNGGU_PEMBAYARAN',
        'DIBAYAR',
        'DIPROSES',
        'DIKIRIM',
        'SELESAI',
        'DIBATALKAN',
        'KEDALUWARSA',
    ];

    public function index(Request $request): JsonResponse
    {
        $validator = Validator::make($request->query(), [
            'period' => ['sometimes', 'in:minggu,bulan,tahun'],
        ]);
        if ($validator->fails()) {
            return response()->json(['error' => 'Periode tidak valid.'], 400);
        }

        $period = $validator->validated()['period'] ?? 'bulan';
        $now = CarbonImmutable::now();
        $start = match ($period) {
            'minggu' => $now->subDays(6)->startOfDay(),
            'tahun' => $now->subMonths(11)->startOfMonth(),
            default => $now->subDays(29)->startOfDay(),
        };
        $paidOrders = Order::query()
            ->whereIn('status', self::PAID_STATUSES)
            ->whereBetween('createdAt', [$start, $now])
            ->orderBy('createdAt')
            ->get(['id', 'subtotalIdr', 'totalIdr', 'createdAt']);
        $statusCounts = Order::query()
            ->selectRaw('status, COUNT(*) AS aggregate')
            ->whereBetween('createdAt', [$start, $now])
            ->groupBy('status')
            ->pluck('aggregate', 'status');
        $refundsIdr = (int) ReturnRequest::query()
            ->whereBetween('createdAt', [$start, $now])
            ->whereIn('status', ['REFUND_DIPROSES', 'SELESAI'])
            ->sum('refundAmountIdr');
        $bestSelling = OrderItem::query()
            ->selectRaw('productSlugSnapshot, productNameSnapshot, SUM(quantity) AS sold_quantity')
            ->whereHas('order', static fn ($query) => $query
                ->whereIn('status', self::PAID_STATUSES)
                ->whereBetween('createdAt', [$start, $now]))
            ->groupBy('productSlugSnapshot', 'productNameSnapshot')
            ->orderByDesc('sold_quantity')
            ->limit(5)
            ->get();
        $inventories = Inventory::query()
            ->with(['variant.product', 'variant.color', 'variant.size'])
            ->get();
        $lowStock = $inventories
            ->filter(static fn (Inventory $inventory): bool => $inventory->onHandQty - $inventory->reservedQty <= $inventory->lowStockThreshold)
            ->sortBy(static fn (Inventory $inventory): int => $inventory->onHandQty - $inventory->reservedQty)
            ->take(8)
            ->map(static fn (Inventory $inventory): array => [
                'productName' => $inventory->variant->product->name,
                'productSlug' => $inventory->variant->product->slug,
                'color' => $inventory->variant->color->name,
                'size' => $inventory->variant->size->euSize,
                'available' => max(0, $inventory->onHandQty - $inventory->reservedQty),
                'threshold' => $inventory->lowStockThreshold,
            ])->values();

        $grossRevenueIdr = (int) $paidOrders->sum('subtotalIdr');
        $transactionValueIdr = (int) $paidOrders->sum('totalIdr');

        return response()->json([
            'period' => $period,
            'from' => $start->toISOString(),
            'to' => $now->toISOString(),
            'grossRevenueIdr' => $grossRevenueIdr,
            'netRevenueIdr' => max(0, $grossRevenueIdr - $refundsIdr),
            'refundsIdr' => $refundsIdr,
            'transactionCount' => $paidOrders->count(),
            'averageOrderValueIdr' => $paidOrders->isNotEmpty()
                ? (int) round($transactionValueIdr / $paidOrders->count())
                : 0,
            'statusCounts' => collect(self::ORDER_STATUSES)
                ->mapWithKeys(static fn (string $status): array => [$status => (int) ($statusCounts[$status] ?? 0)]),
            'salesSeries' => $this->series($paidOrders, $period, $start, $now),
            'bestSelling' => $bestSelling->map(static fn (OrderItem $item): array => [
                'productName' => $item->productNameSnapshot,
                'productSlug' => $item->productSlugSnapshot,
                'quantity' => (int) $item->sold_quantity,
            ]),
            'lowStock' => $lowStock,
            'pendingNotifications' => Notification::query()->where('status', 'PENDING')->count(),
        ])->header('Cache-Control', 'no-store');
    }

    /**
     * @param  Collection<int, Order>  $orders
     * @return list<array{key: string, revenueIdr: int, label: string}>
     */
    private function series(
        $orders,
        string $period,
        CarbonImmutable $start,
        CarbonImmutable $now
    ): array {
        $buckets = [];
        $cursor = $start;
        while ($cursor <= $now) {
            $key = $period === 'tahun' ? $cursor->format('Y-m') : $cursor->toDateString();
            $buckets[$key] = 0;
            $cursor = $period === 'tahun' ? $cursor->addMonth()->startOfMonth() : $cursor->addDay();
        }

        foreach ($orders as $order) {
            $key = $period === 'tahun'
                ? $order->createdAt->format('Y-m')
                : $order->createdAt->toDateString();
            $buckets[$key] = ($buckets[$key] ?? 0) + $order->subtotalIdr;
        }

        $series = [];
        foreach ($buckets as $key => $revenue) {
            $date = CarbonImmutable::parse($key, 'UTC');
            $series[] = [
                'key' => $key,
                'revenueIdr' => (int) $revenue,
                'label' => $period === 'tahun'
                    ? $date->locale('id')->translatedFormat('M')
                    : ($period === 'minggu'
                        ? $date->locale('id')->translatedFormat('j M')
                        : $date->locale('id')->translatedFormat('j')),
            ];
        }

        return $series;
    }
}
