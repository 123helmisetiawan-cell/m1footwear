<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NewsletterSubscriber;
use App\Models\OrderItem;
use App\Models\ProductReview;
use App\Models\ProductVariant;
use App\Models\RestockNotification;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Services\OrderAccessService;
use App\Services\OrderQueryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class EngagementController extends Controller
{
    public function newsletter(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'email', 'max:191'],
            'consent' => ['required', 'boolean'],
            'source' => ['sometimes', 'string', 'max:64'],
        ]);
        if ($validator->fails() || $request->input('consent') !== true) {
            $message = $request->input('consent') !== true
                ? 'Persetujuan kebijakan privasi wajib dicentang.'
                : $validator->errors()->first();

            return $this->error($message, 'VALIDATION_ERROR', 400);
        }

        $data = $validator->validated();
        $email = Str::lower(trim($data['email']));
        $subscriber = NewsletterSubscriber::query()->where('email', $email)->first();
        if (! $subscriber) {
            $subscriber = new NewsletterSubscriber;
            $subscriber->setAttribute('email', $email);
            $subscriber->setAttribute('createdAt', now());
        }
        $subscriber->forceFill([
            'consentedAt' => now(),
            'consentSource' => $data['source'] ?? 'footer',
            'isActive' => true,
            'unsubscribedAt' => null,
        ])->save();

        return response()->json([
            'status' => 'subscribed',
            'message' => 'Terima kasih. Alamat email Anda telah terdaftar pada newsletter M1 Footwear.',
        ], 201);
    }

    public function restock(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'variantId' => ['required', 'string', 'min:1'],
            'email' => ['required', 'email', 'max:191'],
        ]);
        if ($validator->fails()) {
            return $this->error($validator->errors()->first(), 'VALIDATION_ERROR', 400);
        }

        $data = $validator->validated();
        $variant = ProductVariant::query()->find($data['variantId']);
        if (! $variant) {
            return $this->error('Varian produk tidak ditemukan.', 'VARIANT_NOT_FOUND', 404);
        }

        $user = $request->attributes->get('better_auth.user');
        $email = Str::lower(trim($data['email']));
        $notification = RestockNotification::query()
            ->where('variantId', $variant->id)
            ->where('email', $email)
            ->first();
        if (! $notification) {
            $notification = new RestockNotification;
            $notification->setAttribute('variantId', $variant->id);
            $notification->setAttribute('email', $email);
            $notification->setAttribute('createdAt', now());
        }
        $notification->forceFill([
            'userId' => $user instanceof User ? $user->getKey() : null,
            'status' => 'SUBSCRIBED',
            'notifiedAt' => null,
        ])->save();

        return response()->json([
            'status' => 'subscribed',
            'message' => 'Kami akan memberi tahu Anda melalui email ketika ukuran ini tersedia kembali.',
        ], 201);
    }

    public function returnRequest(
        Request $request,
        OrderQueryService $orders
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'orderNumber' => ['required', 'string', 'min:3', 'max:191'],
            'guestToken' => ['nullable', 'string', 'max:191'],
            'type' => ['required', 'in:RETURN,EXCHANGE,REFUND'],
            'reason' => ['required', 'string', 'min:4', 'max:120'],
            'description' => ['required', 'string', 'min:10', 'max:1000'],
        ]);
        if ($validator->fails()) {
            return $this->error($validator->errors()->first(), 'VALIDATION_ERROR', 400);
        }

        $data = $validator->validated();
        $user = $request->attributes->get('better_auth.user');
        $userId = $user instanceof User ? (string) $user->getKey() : null;
        $role = $user instanceof User ? ($user->role?->key ?? $user->roleKey) : null;
        $access = $orders->getAuthorizedDetail(
            $data['orderNumber'],
            $userId,
            $role,
            $data['guestToken'] ?? null
        );
        if (! $access['found']) {
            return $this->error('Pesanan tidak ditemukan.', 'ORDER_NOT_FOUND', 404);
        }
        if (! $access['authorized']) {
            return $this->error('Akses ditolak.', 'FORBIDDEN', $userId ? 403 : 401);
        }
        if (! OrderAccessService::canSubmitReturnRequest($access['order']->status)) {
            return $this->error(
                'Pengajuan retur/refund hanya tersedia untuk pesanan Dikirim atau Selesai.',
                'RETURN_NOT_ALLOWED',
                409
            );
        }

        $returnNumber = 'RET-'.now()->format('Ymd').'-'.strtoupper(bin2hex(random_bytes(2)));
        $return = ReturnRequest::forceCreate([
            'returnNumber' => $returnNumber,
            'orderId' => $access['order']->id,
            'userId' => $userId,
            'guestEmail' => $access['order']->guestEmail,
            'type' => $data['type'],
            'reason' => $data['reason'],
            'description' => $data['description'],
            'evidenceUrls' => [],
            'status' => 'DIAJUKAN',
        ]);

        return response()->json([
            'returnRequest' => [
                'id' => $return->id,
                'returnNumber' => $return->returnNumber,
                'status' => $return->status,
            ],
        ], 201);
    }

    public function review(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'orderItemId' => ['required', 'string', 'min:1'],
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'title' => ['nullable', 'string', 'max:120'],
            'comment' => ['required', 'string', 'min:8', 'max:1000'],
        ]);
        if ($validator->fails()) {
            return $this->error($validator->errors()->first(), 'VALIDATION_ERROR', 400);
        }

        $user = $request->attributes->get('better_auth.user');
        if (! $user instanceof User) {
            return $this->error('Autentikasi diperlukan.', 'UNAUTHORIZED', 401);
        }
        $data = $validator->validated();
        $item = OrderItem::query()
            ->with(['order', 'variant', 'review'])
            ->find($data['orderItemId']);
        if (! $item) {
            return $this->error('Item pesanan tidak ditemukan.', 'ORDER_ITEM_NOT_FOUND', 404);
        }

        if (! OrderAccessService::canSubmitVerifiedReview(
            $item->order->status,
            $item->order->userId,
            (string) $user->getKey(),
            $item->review !== null
        )) {
            return $this->error(
                'Ulasan terverifikasi hanya dapat dikirim satu kali untuk pesanan milik Anda yang sudah Selesai.',
                'REVIEW_NOT_ALLOWED',
                403
            );
        }
        if (! $item->variant?->productId) {
            return $this->error('Produk terkait sudah tidak tersedia untuk diulas.', 'PRODUCT_NOT_AVAILABLE', 409);
        }

        $review = ProductReview::forceCreate([
            'productId' => $item->variant->productId,
            'orderItemId' => $item->id,
            'userId' => $user->getKey(),
            'rating' => (int) $data['rating'],
            'title' => $data['title'] ?? null,
            'comment' => $data['comment'],
            'isVerifiedPurchase' => true,
            'status' => 'PENDING',
        ]);

        return response()->json([
            'review' => ['id' => $review->id, 'status' => $review->status],
            'message' => 'Ulasan terverifikasi dikirim dan menunggu moderasi admin.',
        ], 201);
    }

    private function error(string $message, string $code, int $status): JsonResponse
    {
        return response()->json(['error' => $message, 'code' => $code], $status);
    }
}
