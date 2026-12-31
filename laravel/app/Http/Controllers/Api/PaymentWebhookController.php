<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PaymentWebhookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use JsonException;

class PaymentWebhookController extends Controller
{
    public function midtrans(Request $request, PaymentWebhookService $webhooks): JsonResponse
    {
        try {
            $payload = json_decode($request->getContent(), true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return response()->json([
                'error' => 'Body JSON tidak valid.',
                'code' => 'INVALID_JSON',
            ], 400);
        }

        $result = $webhooks->processMidtransWebhook($payload);

        return response()->json($result['body'], $result['statusCode'])
            ->header('Cache-Control', 'no-store');
    }
}
