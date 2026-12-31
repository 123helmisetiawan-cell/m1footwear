<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Exceptions\BusinessException;
use App\Http\Controllers\Controller;
use App\Services\CartOwnerResolver;
use App\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CartController extends Controller
{
    public function show(Request $request, CartOwnerResolver $owners, CartService $cart): JsonResponse
    {
        $context = $owners->resolve($request);
        $summary = $context->owner ? $cart->getSummary($context->owner) : self::emptySummary();

        return response()->json(['cart' => $summary])->header('Cache-Control', 'no-store');
    }

    public function addItem(
        Request $request,
        CartOwnerResolver $owners,
        CartService $cart
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'variantId' => ['required', 'string', 'min:1'],
            'quantity' => ['sometimes', 'integer', 'min:1', 'max:20'],
        ]);
        if ($validator->fails()) {
            return $this->error($validator->errors()->first(), 'VALIDATION_ERROR', 400);
        }

        try {
            $context = $owners->resolve($request, true);
            if (! $context->owner) {
                return $this->error('Gagal menginisialisasi sesi keranjang.', 'CART_INIT_FAILED', 500);
            }
            $summary = $cart->addItem(
                $context->owner,
                $validator->validated()['variantId'],
                (int) ($validator->validated()['quantity'] ?? 1)
            );
            $response = response()->json(['cart' => $summary], 201);
            if ($context->cookie) {
                $response->withCookie($context->cookie);
            }

            return $response;
        } catch (BusinessException $exception) {
            return $this->error($exception->getMessage(), $exception->errorCode, $exception->statusCode);
        }
    }

    public function updateItem(
        Request $request,
        string $itemId,
        CartOwnerResolver $owners,
        CartService $cart
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'quantity' => ['required', 'integer', 'min:0', 'max:20'],
        ]);
        if ($validator->fails()) {
            return $this->error('Jumlah barang tidak valid.', 'VALIDATION_ERROR', 400);
        }

        $context = $owners->resolve($request);
        if (! $context->owner) {
            return $this->error('Keranjang tidak ditemukan.', 'CART_NOT_FOUND', 404);
        }

        try {
            return response()->json([
                'cart' => $cart->updateItemQuantity(
                    $context->owner,
                    $itemId,
                    (int) $validator->validated()['quantity']
                ),
            ]);
        } catch (BusinessException $exception) {
            return $this->error($exception->getMessage(), $exception->errorCode, $exception->statusCode);
        }
    }

    public function removeItem(
        Request $request,
        string $itemId,
        CartOwnerResolver $owners,
        CartService $cart
    ): JsonResponse {
        $context = $owners->resolve($request);
        if (! $context->owner) {
            return $this->error('Keranjang tidak ditemukan.', 'CART_NOT_FOUND', 404);
        }

        try {
            return response()->json(['cart' => $cart->removeItem($context->owner, $itemId)]);
        } catch (BusinessException $exception) {
            return $this->error($exception->getMessage(), $exception->errorCode, $exception->statusCode);
        }
    }

    public function merge(
        Request $request,
        CartOwnerResolver $owners,
        CartService $cart
    ): JsonResponse {
        $context = $owners->resolve($request);
        if (! $context->userId) {
            return $this->error('Autentikasi diperlukan.', 'UNAUTHORIZED', 401);
        }
        if (! $context->guestTokenHash) {
            return response()->json(['merged' => false, 'adjustments' => []]);
        }

        $result = $cart->mergeGuestCartIntoUserCart(
            $context->userId,
            $context->guestTokenHash
        );

        return response()->json([
            'merged' => true,
            ...$result,
        ])->withCookie($owners->clearGuestCookie());
    }

    /**
     * @return array<string, mixed>
     */
    private static function emptySummary(): array
    {
        return [
            'cartId' => null,
            'items' => [],
            'totalQuantity' => 0,
            'subtotalIdr' => 0,
            'discountIdr' => 0,
            'totalIdr' => 0,
            'totalWeightGrams' => 0,
        ];
    }

    private function error(string $message, string $code, int $status): JsonResponse
    {
        return response()->json(['error' => $message, 'code' => $code], $status);
    }
}
