<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Voucher;
use App\Models\VoucherRedemption;
use App\Services\CartOwnerResolver;
use App\Services\CartService;
use App\Services\VoucherService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class VoucherController extends Controller
{
    public function validateCode(
        Request $request,
        CartOwnerResolver $owners,
        CartService $cartService
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'code' => ['required', 'string', 'min:1', 'max:40'],
            'guestEmail' => ['nullable', 'email', 'max:191'],
        ]);
        if ($validator->fails()) {
            return response()->json([
                'error' => $validator->errors()->first(),
                'code' => 'VALIDATION_ERROR',
            ], 400);
        }

        $context = $owners->resolve($request);
        if (! $context->owner) {
            return response()->json(['error' => 'Keranjang kosong.', 'code' => 'EMPTY_CART'], 400);
        }
        $cart = $cartService->getSummary($context->owner);
        if ($cart['items'] === []) {
            return response()->json(['error' => 'Keranjang kosong.', 'code' => 'EMPTY_CART'], 400);
        }

        $data = $validator->validated();
        $code = Str::upper(trim($data['code']));
        $voucher = Voucher::query()->where('code', $code)->first();
        if (! $voucher) {
            return response()->json([
                'error' => 'Kode voucher tidak ditemukan.',
                'code' => 'VOUCHER_NOT_FOUND',
            ], 404);
        }

        $user = $request->attributes->get('better_auth.user');
        $userId = $user instanceof User ? (string) $user->getKey() : null;
        $guestEmail = isset($data['guestEmail']) ? Str::lower(trim($data['guestEmail'])) : null;
        $priorCount = 0;
        if ($userId || $guestEmail) {
            $priorCount = VoucherRedemption::query()
                ->where('voucherId', $voucher->id)
                ->whereIn('status', ['RESERVED', 'APPLIED'])
                ->where($userId ? 'userId' : 'guestEmail', $userId ?? $guestEmail)
                ->count();
        }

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
        ], array_map(static fn (array $item): array => [
            'categoryId' => $item['categoryId'],
            'lineTotalIdr' => $item['lineTotalIdr'],
        ], $cart['items']), $priorCount);

        if (! $evaluation['valid']) {
            return response()->json([
                'error' => $evaluation['message'],
                'code' => $evaluation['code'],
            ], 400);
        }

        return response()->json([
            'valid' => true,
            'voucher' => [
                'code' => $evaluation['code'],
                'discountIdr' => $evaluation['discountIdr'],
            ],
        ]);
    }
}
