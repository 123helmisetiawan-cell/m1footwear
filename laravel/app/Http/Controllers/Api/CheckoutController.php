<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Exceptions\BusinessException;
use App\Exceptions\IntegrationException;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\CartOwnerResolver;
use App\Services\CheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CheckoutController extends Controller
{
    public function store(
        Request $request,
        CartOwnerResolver $owners,
        CheckoutService $checkout
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'guestEmail' => ['nullable', 'email', 'max:191'],
            'shipping.recipientName' => ['required', 'string', 'min:2', 'max:100'],
            'shipping.recipientPhone' => ['required', 'string', 'regex:/^[0-9+\-\s]{8,20}$/'],
            'shipping.streetAddress' => ['required', 'string', 'min:6', 'max:300'],
            'shipping.subdistrict' => ['nullable', 'string', 'max:100'],
            'shipping.city' => ['required', 'string', 'min:2', 'max:100'],
            'shipping.province' => ['required', 'string', 'min:2', 'max:100'],
            'shipping.postalCode' => ['required', 'regex:/^\d{5}$/'],
            'shipping.courierCode' => ['required', 'string', 'min:2', 'max:40'],
            'shipping.courierService' => ['required', 'string', 'min:1', 'max:40'],
            'voucherCode' => ['nullable', 'string', 'max:40'],
            'customerNotes' => ['nullable', 'string', 'max:400'],
        ]);
        if ($validator->fails()) {
            return response()->json([
                'error' => $validator->errors()->first(),
                'code' => 'VALIDATION_ERROR',
            ], 400);
        }

        $context = $owners->resolve($request);
        if (! $context->owner) {
            return response()->json(['error' => 'Keranjang belanja kosong.', 'code' => 'EMPTY_CART'], 400);
        }

        $user = $request->attributes->get('better_auth.user');
        $userId = $user instanceof User ? (string) $user->getKey() : null;
        $data = $validator->validated();

        try {
            $result = $checkout->createOrder($context->owner, [
                'actorUserId' => $userId,
                'guestEmail' => $data['guestEmail'] ?? null,
                'shipping' => $data['shipping'],
                'voucherCode' => $data['voucherCode'] ?? null,
                'customerNotes' => $data['customerNotes'] ?? null,
            ]);

            return response()->json($result, 201);
        } catch (BusinessException|IntegrationException $exception) {
            return response()->json([
                'error' => $exception->getMessage(),
                'code' => $exception->errorCode,
            ], $exception->statusCode);
        }
    }
}
