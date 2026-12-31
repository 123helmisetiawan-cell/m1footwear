<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\BusinessException;
use App\Exceptions\IntegrationException;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\StockReservation;
use App\Models\User;
use App\Models\Voucher;
use App\Models\VoucherRedemption;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

final class CheckoutService
{
    public function __construct(
        private readonly ShippingService $shippingService,
        private readonly MidtransService $midtransService
    ) {}

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function createOrder(CartOwner $owner, array $input): array
    {
        if (! in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true)) {
            throw new BusinessException(
                'Checkout membutuhkan database MySQL/MariaDB dengan transaksi InnoDB.',
                'UNSUPPORTED_DATABASE_DRIVER',
                503
            );
        }

        $actorUserId = $input['actorUserId'] ?? null;
        $isGuest = ! $actorUserId;
        $guestEmail = isset($input['guestEmail'])
            ? strtolower(trim((string) $input['guestEmail']))
            : null;

        if ($isGuest && ! $guestEmail) {
            throw new BusinessException(
                'Email wajib diisi untuk checkout tamu agar tautan pelacakan dapat dikirim.',
                'GUEST_EMAIL_REQUIRED'
            );
        }

        $existingCart = $this->findCart($owner);
        if (! $existingCart) {
            throw new BusinessException('Keranjang belanja masih kosong.', 'EMPTY_CART');
        }

        $existingCart->load('items.variant.product');
        if ($existingCart->items->isEmpty()) {
            throw new BusinessException('Keranjang belanja masih kosong.', 'EMPTY_CART');
        }

        $totalWeightGrams = 0;
        foreach ($existingCart->items as $item) {
            $weight = (int) ($item->variant->weightGrams ?? $item->variant->product->weightGrams);
            $totalWeightGrams += $weight * $item->quantity;
        }

        $shipping = $input['shipping'];
        $quotes = $this->shippingService->fetchRates(
            (string) $shipping['postalCode'],
            $totalWeightGrams,
            null,
            (string) $shipping['courierCode']
        );
        $selectedQuote = null;
        foreach ($quotes as $quote) {
            if (strtolower($quote['courierCode']) === strtolower($shipping['courierCode'])
                && strtolower($quote['courierService']) === strtolower($shipping['courierService'])) {
                $selectedQuote = $quote;
                break;
            }
        }
        if (! $selectedQuote) {
            throw new BusinessException(
                'Layanan kurir yang dipilih tidak tersedia dari Biteship untuk kode pos ini.',
                'SHIPPING_QUOTE_NOT_FOUND'
            );
        }

        $ttlMinutes = (int) config('services.m1.stock_reservation_ttl_minutes', 30);
        if ($ttlMinutes < 5 || $ttlMinutes > 120) {
            throw new BusinessException(
                'STOCK_RESERVATION_TTL_MINUTES harus berada di antara 5 dan 120.',
                'INVALID_RESERVATION_TTL',
                500
            );
        }
        $now = now();
        $paymentExpiresAt = $now->copy()->addMinutes($ttlMinutes);
        $orderNumber = $this->generateOrderNumber();
        $rawGuestToken = null;
        $guestAccessTokenHash = null;

        if ($isGuest) {
            $tokenSecret = config('services.m1.token_hash_secret')
                ?: config('services.m1.better_auth_secret');
            if (! is_string($tokenSecret) || strlen($tokenSecret) < 16) {
                throw new BusinessException(
                    'TOKEN_HASH_SECRET belum dikonfigurasi untuk pesanan tamu.',
                    'TOKEN_SECRET_MISSING',
                    503
                );
            }
            $rawGuestToken = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
            $guestAccessTokenHash = hash_hmac('sha256', $rawGuestToken, $tokenSecret);
        }

        $createdOrder = DB::transaction(function () use (
            $existingCart,
            $input,
            $shipping,
            $actorUserId,
            $isGuest,
            $guestEmail,
            $guestAccessTokenHash,
            $orderNumber,
            $now,
            $paymentExpiresAt,
            $ttlMinutes,
            $selectedQuote
        ): Order {
            $cart = Cart::query()
                ->whereKey($existingCart->id)
                ->with([
                    'items' => static fn ($query) => $query->orderBy('variantId'),
                    'items.variant.color',
                    'items.variant.size',
                    'items.variant.product.category',
                    'items.variant.product.images' => static fn ($query) => $query->orderBy('sortOrder'),
                ])
                ->first();

            if (! $cart || $cart->items->isEmpty()) {
                throw new BusinessException('Keranjang belanja kosong.', 'EMPTY_CART');
            }

            $inventories = [];
            foreach ($cart->items as $item) {
                $inventory = Inventory::query()
                    ->where('variantId', $item->variantId)
                    ->lockForUpdate()
                    ->first();

                if (! $inventory) {
                    throw new BusinessException(
                        "Data stok untuk {$item->variant->sku} tidak ditemukan.",
                        'INVENTORY_MISSING',
                        409
                    );
                }

                $available = $inventory->onHandQty - $inventory->reservedQty;
                if ($available < $item->quantity) {
                    $remaining = max(0, $available);
                    $productName = $item->variant->product->name;
                    $colorName = $item->variant->color->name;
                    $euSize = $item->variant->size->euSize;
                    throw new BusinessException(
                        "Stok {$productName} ({$colorName}, EU {$euSize}) tersisa {$remaining} pasang.",
                        'INSUFFICIENT_STOCK',
                        409
                    );
                }

                $inventories[$item->variantId] = $inventory;
            }

            $voucherId = null;
            $voucherCodeSnapshot = null;
            $voucherDiscountIdr = 0;
            $voucher = null;
            if (isset($input['voucherCode']) && trim((string) $input['voucherCode']) !== '') {
                $code = strtoupper(trim((string) $input['voucherCode']));
                $voucher = Voucher::query()->where('code', $code)->first();
                if (! $voucher) {
                    throw new BusinessException('Kode voucher tidak ditemukan.', 'VOUCHER_INVALID');
                }

                $redemptions = VoucherRedemption::query()
                    ->where('voucherId', $voucher->id)
                    ->whereIn('status', ['RESERVED', 'APPLIED'])
                    ->where($actorUserId ? 'userId' : 'guestEmail', $actorUserId ?? $guestEmail)
                    ->count();
                $preliminaryLines = $cart->items->map(static function (CartItem $item): array {
                    $unitPriceIdr = $item->variant->discountPriceIdr ?? $item->variant->priceIdr;

                    return [
                        'categoryId' => $item->variant->product->categoryId,
                        'lineTotalIdr' => Idr::multiply($unitPriceIdr, $item->quantity),
                    ];
                })->all();
                $evaluation = VoucherService::evaluate([
                    'id' => $voucher->id,
                    'code' => $voucher->code,
                    'name' => $voucher->name,
                    'type' => $voucher->type,
                    'value' => $voucher->value,
                    'maxDiscountIdr' => $voucher->maxDiscountIdr,
                    'minOrderIdr' => $voucher->minOrderIdr,
                    'globalQuota' => $voucher->globalQuota,
                    'usedCount' => $voucher->usedCount,
                    'perUserLimit' => $voucher->perUserLimit,
                    'categoryId' => $voucher->categoryId,
                    'startsAt' => $voucher->startsAt,
                    'endsAt' => $voucher->endsAt,
                    'isActive' => $voucher->isActive,
                ], $preliminaryLines, $redemptions, $now);

                if (! $evaluation['valid']) {
                    throw new BusinessException(
                        $evaluation['message'],
                        'VOUCHER_'.$evaluation['code']
                    );
                }

                if ($voucher->globalQuota !== null) {
                    $updated = Voucher::query()
                        ->whereKey($voucher->id)
                        ->where('usedCount', '<', $voucher->globalQuota)
                        ->increment('usedCount');
                    if ($updated === 0) {
                        throw new BusinessException(
                            'Kuota voucher baru saja habis.',
                            'VOUCHER_GLOBAL_QUOTA_EXHAUSTED',
                            409
                        );
                    }
                } else {
                    $voucher->increment('usedCount');
                }

                $voucherId = $voucher->id;
                $voucherCodeSnapshot = $voucher->code;
                $voucherDiscountIdr = $evaluation['discountIdr'];
            }

            $totals = CheckoutPricingService::compute(
                $cart->items->map(static fn (CartItem $item): array => [
                    'variantId' => $item->variantId,
                    'priceIdr' => $item->variant->priceIdr,
                    'discountPriceIdr' => $item->variant->discountPriceIdr,
                    'quantity' => $item->quantity,
                ])->all(),
                $voucherDiscountIdr,
                $selectedQuote['costIdr'],
                0
            );

            $order = Order::forceCreate([
                'orderNumber' => $orderNumber,
                'userId' => $actorUserId,
                'guestEmail' => $isGuest ? $guestEmail : null,
                'guestAccessTokenHash' => $guestAccessTokenHash,
                'guestAccessTokenExpiresAt' => $isGuest ? $now->copy()->addDays(60) : null,
                'status' => 'MENUNGGU_PEMBAYARAN',
                'subtotalIdr' => $totals['subtotalIdr'],
                'discountIdr' => $totals['productDiscountIdr'],
                'voucherDiscountIdr' => $totals['voucherDiscountIdr'],
                'shippingCostIdr' => $totals['shippingCostIdr'],
                'taxIdr' => $totals['taxIdr'],
                'totalIdr' => $totals['totalIdr'],
                'voucherId' => $voucherId,
                'voucherCodeSnapshot' => $voucherCodeSnapshot,
                'recipientNameSnapshot' => $shipping['recipientName'],
                'recipientPhoneSnapshot' => $shipping['recipientPhone'],
                'shippingAddressSnapshot' => [
                    'streetAddress' => $shipping['streetAddress'],
                    'subdistrict' => $shipping['subdistrict'] ?? null,
                    'city' => $shipping['city'],
                    'province' => $shipping['province'],
                    'postalCode' => $shipping['postalCode'],
                    'countryCode' => 'ID',
                ],
                'shippingProvider' => 'BITESHIP',
                'shippingService' => $selectedQuote['courierCode'].':'.$selectedQuote['courierService'],
                'shippingEtaText' => $selectedQuote['estimatedDeliveryText'],
                'customerNotes' => $input['customerNotes'] ?? null,
                'paymentExpiresAt' => $paymentExpiresAt,
            ]);

            OrderStatusHistory::forceCreate([
                'orderId' => $order->id,
                'fromStatus' => null,
                'toStatus' => 'MENUNGGU_PEMBAYARAN',
                'reason' => "Pesanan dibuat melalui checkout dengan reservasi stok {$ttlMinutes} menit.",
                'source' => 'CUSTOMER',
                'actorId' => $actorUserId,
            ]);

            $lineByVariant = [];
            foreach ($totals['lines'] as $line) {
                $lineByVariant[$line['variantId']] = $line;
            }

            foreach ($cart->items as $item) {
                $variant = $item->variant;
                $image = $variant->product->images->firstWhere('isPrimary', true)
                    ?? $variant->product->images->first();
                $computed = $lineByVariant[$item->variantId];

                OrderItem::forceCreate([
                    'orderId' => $order->id,
                    'variantId' => $item->variantId,
                    'productNameSnapshot' => $variant->product->name,
                    'productSlugSnapshot' => $variant->product->slug,
                    'skuSnapshot' => $variant->sku,
                    'colorNameSnapshot' => $variant->color->name,
                    'sizeCodeSnapshot' => $variant->size->code,
                    'imageUrlSnapshot' => $image?->url,
                    'unitPriceIdrSnapshot' => $computed['unitPriceIdr'],
                    'discountIdrSnapshot' => $computed['discountIdr'],
                    'finalUnitPriceIdr' => $computed['finalUnitPriceIdr'],
                    'quantity' => $item->quantity,
                    'lineTotalIdr' => $computed['lineTotalIdr'],
                ]);

                $inventory = $inventories[$item->variantId];
                $inventory->forceFill([
                    'reservedQty' => $inventory->reservedQty + $item->quantity,
                    'version' => $inventory->version + 1,
                ])->save();

                StockReservation::forceCreate([
                    'variantId' => $item->variantId,
                    'orderId' => $order->id,
                    'quantity' => $item->quantity,
                    'status' => 'ACTIVE',
                    'expiresAt' => $paymentExpiresAt,
                ]);

                InventoryMovement::forceCreate([
                    'variantId' => $item->variantId,
                    'type' => 'RESERVE',
                    'quantityDelta' => -$item->quantity,
                    'balanceAfter' => $inventory->onHandQty - $inventory->reservedQty,
                    'reason' => "Reservasi checkout {$order->orderNumber}",
                    'referenceType' => 'ORDER',
                    'referenceId' => $order->id,
                    'actorId' => $actorUserId,
                ]);
            }

            if ($voucherId) {
                VoucherRedemption::forceCreate([
                    'voucherId' => $voucherId,
                    'orderId' => $order->id,
                    'userId' => $actorUserId,
                    'guestEmail' => $isGuest ? $guestEmail : null,
                    'discountIdr' => $totals['voucherDiscountIdr'],
                    'status' => 'RESERVED',
                ]);
            }

            Payment::forceCreate([
                'orderId' => $order->id,
                'provider' => 'MIDTRANS',
                'providerOrderId' => $order->orderNumber,
                'status' => 'PENDING',
                'grossAmountIdr' => $totals['totalIdr'],
                'expiresAt' => $paymentExpiresAt,
            ]);

            CartItem::query()->where('cartId', $cart->id)->delete();

            return $order;
        });

        $snapToken = null;
        $redirectUrl = null;
        $paymentNote = null;
        if (config('services.midtrans.server_key') && config('services.midtrans.client_key')) {
            $customerEmail = $isGuest
                ? $guestEmail
                : ($actorUserId ? User::query()->whereKey($actorUserId)->value('email') : null);

            if (! is_string($customerEmail) || trim($customerEmail) === '') {
                Log::error('Email pelanggan tidak tersedia untuk membuat transaksi Midtrans.', [
                    'orderNumber' => $createdOrder->orderNumber,
                ]);
                $paymentNote = 'Pesanan berhasil dibuat, tetapi email akun tidak tersedia sehingga pembayaran belum dapat dilanjutkan.';
            } else {
                try {
                    $snap = $this->midtransService->createSnapTransaction(
                        $createdOrder->orderNumber,
                        $createdOrder->totalIdr,
                        $shipping['recipientName'],
                        $customerEmail,
                        $shipping['recipientPhone'],
                        $ttlMinutes
                    );
                    $snapToken = $snap['token'];
                    $redirectUrl = $snap['redirectUrl'];

                    Payment::query()
                        ->where('providerOrderId', $createdOrder->orderNumber)
                        ->update(['snapToken' => $snapToken, 'redirectUrl' => $redirectUrl]);
                } catch (IntegrationException|ConnectionException $exception) {
                    Log::error('Gagal membuat token Midtrans Snap.', [
                        'orderNumber' => $createdOrder->orderNumber,
                        'error' => $exception->getMessage(),
                    ]);
                    $paymentNote = 'Pesanan dan reservasi stok berhasil dibuat, tetapi token Midtrans gagal dibuat. Silakan coba ulang pembayaran.';
                }
            }
        } else {
            $paymentNote = 'Midtrans Sandbox belum dikonfigurasi. Token Snap belum dibuat.';
        }

        return [
            'orderId' => $createdOrder->id,
            'orderNumber' => $createdOrder->orderNumber,
            'status' => 'MENUNGGU_PEMBAYARAN',
            'subtotalIdr' => $createdOrder->subtotalIdr,
            'discountIdr' => $createdOrder->discountIdr,
            'voucherDiscountIdr' => $createdOrder->voucherDiscountIdr,
            'shippingCostIdr' => $createdOrder->shippingCostIdr,
            'totalIdr' => $createdOrder->totalIdr,
            'paymentExpiresAt' => $createdOrder->paymentExpiresAt->toISOString(),
            'guestTrackingToken' => $rawGuestToken,
            'payment' => [
                'provider' => 'MIDTRANS',
                'snapToken' => $snapToken,
                'redirectUrl' => $redirectUrl,
                ...($paymentNote !== null ? ['note' => $paymentNote] : []),
            ],
        ];
    }

    private function findCart(CartOwner $owner): ?Cart
    {
        return Cart::query()
            ->where(
                $owner->userId !== null ? 'userId' : 'sessionTokenHash',
                $owner->userId ?? $owner->sessionTokenHash
            )
            ->first();
    }

    private function generateOrderNumber(): string
    {
        return 'M1-'.now()->format('Ymd').'-'.strtoupper(bin2hex(random_bytes(3)));
    }
}
