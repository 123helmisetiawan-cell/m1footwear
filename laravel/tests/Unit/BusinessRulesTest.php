<?php

namespace Tests\Unit;

use App\Services\CartMergeService;
use App\Services\CheckoutPricingService;
use App\Services\Idr;
use App\Services\OrderAccessService;
use App\Services\OrderStateMachine;
use App\Services\VoucherService;
use DateTimeImmutable;
use InvalidArgumentException;
use Tests\TestCase;

class BusinessRulesTest extends TestCase
{
    public function test_cart_merge_combines_items_and_caps_or_removes_unavailable_stock(): void
    {
        $result = CartMergeService::merge(
            [
                ['variantId' => 'v-a', 'quantity' => 2],
                ['variantId' => 'v-b', 'quantity' => 1],
                ['variantId' => 'v-oos', 'quantity' => 1],
            ],
            [
                ['variantId' => 'v-a', 'quantity' => 3],
                ['variantId' => 'v-b', 'quantity' => 1],
            ],
            ['v-a' => 4, 'v-b' => 5, 'v-oos' => 0]
        );

        self::assertSame([
            ['variantId' => 'v-a', 'quantity' => 4],
            ['variantId' => 'v-b', 'quantity' => 2],
        ], $result['items']);
        self::assertSame([
            [
                'variantId' => 'v-a',
                'requestedQuantity' => 5,
                'finalQuantity' => 4,
                'reason' => 'CAPPED_TO_STOCK',
            ],
            [
                'variantId' => 'v-oos',
                'requestedQuantity' => 1,
                'finalQuantity' => 0,
                'reason' => 'OUT_OF_STOCK',
            ],
        ], $result['adjustments']);
    }

    public function test_checkout_pricing_recomputes_rupiah_totals_and_rejects_invalid_amounts(): void
    {
        $totals = CheckoutPricingService::compute([
            ['variantId' => 'v1', 'priceIdr' => 400000, 'discountPriceIdr' => 350000, 'quantity' => 2],
            ['variantId' => 'v2', 'priceIdr' => 250000, 'discountPriceIdr' => null, 'quantity' => 1],
        ], 50000, 22000);

        self::assertSame(1050000, $totals['subtotalIdr']);
        self::assertSame(100000, $totals['productDiscountIdr']);
        self::assertSame(50000, $totals['voucherDiscountIdr']);
        self::assertSame(922000, $totals['totalIdr']);

        $discountCapped = CheckoutPricingService::compute([
            ['variantId' => 'v1', 'priceIdr' => 200000, 'discountPriceIdr' => null, 'quantity' => 1],
        ], 500000, 18000);
        self::assertSame(200000, $discountCapped['voucherDiscountIdr']);
        self::assertSame(18000, $discountCapped['totalIdr']);

        $this->expectException(InvalidArgumentException::class);
        CheckoutPricingService::compute([
            ['variantId' => 'v1', 'priceIdr' => 200000, 'discountPriceIdr' => null, 'quantity' => 0],
        ]);
    }

    public function test_voucher_evaluation_preserves_limits_category_scope_and_discount_cap(): void
    {
        $voucher = [
            'id' => 'v-1',
            'code' => 'M1HEMAT10',
            'type' => 'PERCENTAGE',
            'value' => 10,
            'maxDiscountIdr' => 40000,
            'minOrderIdr' => 300000,
            'globalQuota' => 100,
            'usedCount' => 12,
            'perUserLimit' => 1,
            'categoryId' => null,
            'startsAt' => new DateTimeImmutable('2026-12-01T00:00:00Z'),
            'endsAt' => new DateTimeImmutable('2027-01-31T23:59:59Z'),
            'isActive' => true,
        ];

        $valid = VoucherService::evaluate(
            $voucher,
            [['categoryId' => 'cat-1', 'lineTotalIdr' => 500000]],
            0,
            new DateTimeImmutable('2026-12-27T10:00:00Z')
        );
        self::assertSame(40000, $valid['discountIdr']);

        $categoryMismatch = VoucherService::evaluate(
            [...$voucher, 'categoryId' => 'cat-2'],
            [['categoryId' => 'cat-1', 'lineTotalIdr' => 500000]],
            0,
            new DateTimeImmutable('2026-12-27T10:00:00Z')
        );
        self::assertSame('CATEGORY_NOT_ELIGIBLE', $categoryMismatch['code']);

        $exhausted = VoucherService::evaluate(
            [...$voucher, 'globalQuota' => 12],
            [['categoryId' => 'cat-1', 'lineTotalIdr' => 500000]],
            0,
            new DateTimeImmutable('2026-12-27T10:00:00Z')
        );
        self::assertSame('GLOBAL_QUOTA_EXHAUSTED', $exhausted['code']);
    }

    public function test_order_transitions_and_guest_tokens_enforce_authorization_rules(): void
    {
        self::assertTrue(OrderStateMachine::canTransition(
            'KEDALUWARSA',
            'DIBAYAR',
            'WEBHOOK'
        ));
        self::assertFalse(OrderStateMachine::canTransition(
            'KEDALUWARSA',
            'DIBAYAR',
            'ADMIN'
        ));
        self::assertFalse(OrderAccessService::canAccessOrder(null, 'ADMIN', null, false));
        self::assertTrue(OrderAccessService::canAccessOrder('admin-1', 'ADMIN', null, false));
        self::assertTrue(OrderAccessService::canAccessOrder('user-1', 'CUSTOMER', 'user-1', false));

        $secret = str_repeat('s', 24);
        $token = 'guest-tracking-token';
        $tokenHash = hash_hmac('sha256', $token, $secret);
        self::assertTrue(OrderAccessService::verifyGuestToken($token, $tokenHash, null, $secret));
        self::assertFalse(OrderAccessService::verifyGuestToken(
            $token,
            $tokenHash,
            new DateTimeImmutable('2000-01-01T00:00:00Z'),
            $secret
        ));
        self::assertSame(
            'PERLU_REFUND',
            OrderStateMachine::resolveLatePaymentAction(false)['reconciliationStatus']
        );
    }

    public function test_idr_rejects_values_above_the_safe_integer_boundary(): void
    {
        $this->expectException(InvalidArgumentException::class);
        Idr::assertAmount(9007199254740992);
    }
}
