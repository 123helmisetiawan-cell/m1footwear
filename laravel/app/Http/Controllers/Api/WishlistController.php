<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Exceptions\BusinessException;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\WishlistService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class WishlistController extends Controller
{
    public function index(Request $request, WishlistService $wishlist): JsonResponse
    {
        return response()->json(['items' => $wishlist->getForUser($this->userId($request))])
            ->header('Cache-Control', 'no-store');
    }

    public function store(Request $request, WishlistService $wishlist): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'productId' => ['required', 'string', 'min:1'],
        ]);
        if ($validator->fails()) {
            return response()->json([
                'error' => 'productId tidak valid.',
                'code' => 'VALIDATION_ERROR',
            ], 400);
        }

        try {
            $items = $wishlist->add($this->userId($request), $validator->validated()['productId']);

            return response()->json(['items' => $items], 201);
        } catch (BusinessException $exception) {
            return response()->json([
                'error' => $exception->getMessage(),
                'code' => $exception->errorCode,
            ], $exception->statusCode);
        }
    }

    public function destroy(Request $request, string $productId, WishlistService $wishlist): JsonResponse
    {
        return response()->json([
            'items' => $wishlist->remove($this->userId($request), $productId),
        ]);
    }

    private function userId(Request $request): string
    {
        $user = $request->attributes->get('better_auth.user');
        abort_unless($user instanceof User, 401, 'Autentikasi diperlukan.');

        return (string) $user->getKey();
    }
}
