<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Exceptions\IntegrationException;
use App\Http\Controllers\Controller;
use App\Services\ShippingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ShippingController extends Controller
{
    public function estimate(Request $request, ShippingService $shipping): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'postalCode' => ['required', 'regex:/^\d{5}$/'],
            'weightGrams' => ['sometimes', 'integer', 'min:100', 'max:30000'],
            'itemValueIdr' => ['sometimes', 'integer', 'min:0', 'max:100000000'],
            'couriers' => ['nullable', 'string', 'max:80'],
        ]);
        if ($validator->fails()) {
            return response()->json([
                'error' => $validator->errors()->first(),
                'code' => 'VALIDATION_ERROR',
            ], 400);
        }

        $data = $validator->validated();
        $postalCode = $data['postalCode'];

        try {
            $rates = $shipping->fetchRates(
                $postalCode,
                (int) ($data['weightGrams'] ?? 920),
                isset($data['itemValueIdr']) ? (int) $data['itemValueIdr'] : null,
                $data['couriers'] ?? null
            );

            return response()->json([
                'postalCode' => $postalCode,
                'provider' => 'BITESHIP',
                'rates' => $rates,
            ])->header('Cache-Control', 'no-store');
        } catch (IntegrationException $exception) {
            return response()->json([
                'error' => $exception->getMessage(),
                'code' => $exception->errorCode,
                'postalCode' => $postalCode,
            ], $exception->statusCode);
        }
    }
}
