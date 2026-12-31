<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CmsContent;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\ProductReview;
use App\Models\ReturnRequest;
use App\Models\Session as AuthSession;
use App\Models\StoreSettings;
use App\Models\SupportTicket;
use App\Models\SupportTicketMessage;
use App\Models\User;
use App\Models\Voucher;
use App\Services\LegacyPermissionService;
use App\Services\OrderStateMachine;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AdminSectionController extends Controller
{
    private const SECTION_PERMISSIONS = [
        'inventory' => 'inventory:read',
        'orders' => 'order:read_all',
        'vouchers' => 'voucher:manage',
        'customers' => 'customer:read',
        'reviews' => 'review:moderate',
        'returns' => 'return:manage',
        'support' => 'customer:read',
        'cms' => 'system:configure',
        'staff' => 'role:manage',
        'settings' => 'system:configure',
        'audit' => 'audit:read',
        'reports' => 'report:read',
    ];

    public function index(
        Request $request,
        string $section,
        LegacyPermissionService $permissions
    ): JsonResponse {
        $actor = $this->authorize($request, $section, $permissions);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }

        $items = match ($section) {
            'inventory' => Inventory::query()
                ->with([
                    'variant.product:id,name,slug',
                    'variant.color:id,name',
                    'variant.size:id,euSize',
                    'variant.inventoryMovements' => static fn ($query) => $query
                        ->select(['variantId', 'type', 'quantityDelta', 'reason', 'createdAt'])
                        ->orderByDesc('createdAt')
                        ->limit(3),
                ])
                ->orderByDesc('updatedAt')->limit(200)->get(),
            'orders' => Order::query()->with([
                'user:id,name,email',
                'items:id,orderId,productNameSnapshot,skuSnapshot,quantity',
                'payments:id,orderId,status,paymentType,grossAmountIdr',
                'shipment:orderId,courierCode,waybillNumber,status',
            ])->orderByDesc('createdAt')->limit(100)->get(),
            'vouchers' => Voucher::query()->with('category:id,name')
                ->withCount('redemptions')->orderByDesc('createdAt')->limit(100)->get()
                ->map(static function (Voucher $voucher): array {
                    $data = $voucher->toArray();
                    $data['_count'] = ['redemptions' => (int) $voucher->redemptions_count];

                    return $data;
                }),
            'customers' => User::query()->where('roleKey', 'CUSTOMER')
                ->whereNull('deletedAt')->withCount('orders')
                ->orderByDesc('createdAt')->limit(100)
                ->get(['id', 'name', 'email', 'phone', 'banned', 'createdAt'])
                ->map(static fn (User $user): array => [...$user->toArray(), '_count' => ['orders' => $user->orders_count]]),
            'reviews' => ProductReview::query()->with([
                'product:id,name,slug',
                'user:id,name,email',
                'moderatedBy:id,name',
            ])->orderByDesc('createdAt')->limit(100)->get(),
            'returns' => ReturnRequest::query()->with([
                'order:id,orderNumber,totalIdr',
                'user:id,name,email',
            ])->orderByDesc('createdAt')->limit(100)->get(),
            'support' => SupportTicket::query()->orderByDesc('updatedAt')->limit(100)->get(),
            'cms' => CmsContent::query()->orderByDesc('updatedAt')->limit(100)->get(),
            'staff' => User::query()->whereIn('roleKey', ['ADMIN', 'SUPER_ADMIN'])
                ->whereNull('deletedAt')->orderByDesc('createdAt')->limit(100)
                ->get(['id', 'name', 'email', 'roleKey', 'banned', 'createdAt']),
            'settings' => StoreSettings::query()->orderByDesc('updatedAt')->limit(1)->get(),
            'audit' => AuditLog::query()->orderByDesc('createdAt')->limit(100)
                ->get(['id', 'actorEmail', 'actorRole', 'action', 'entityType', 'entityId', 'before', 'after', 'createdAt']),
            'reports' => Order::query()->whereIn('status', ['DIBAYAR', 'DIPROSES', 'DIKIRIM', 'SELESAI'])
                ->orderByDesc('createdAt')->limit(100)
                ->get(['orderNumber', 'status', 'subtotalIdr', 'totalIdr', 'createdAt', 'paidAt']),
            default => null,
        };

        if ($items === null) {
            return response()->json(['error' => 'Modul admin tidak ditemukan.'], 404);
        }

        return response()->json(['section' => $section, 'items' => $items])
            ->header('Cache-Control', 'no-store');
    }

    public function store(
        Request $request,
        string $section,
        LegacyPermissionService $permissions
    ): JsonResponse {
        $actor = $this->authorize($request, $section, $permissions);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }
        $body = $this->jsonBody($request);
        if ($body instanceof JsonResponse) {
            return $body;
        }

        if ($section === 'vouchers') {
            $validator = Validator::make($body, [
                'code' => ['required', 'string', 'min:3', 'max:40'],
                'name' => ['required', 'string', 'min:2', 'max:120'],
                'description' => ['nullable', 'string', 'max:500'],
                'type' => ['required', 'in:PERCENTAGE,FIXED_AMOUNT'],
                'value' => ['required', 'integer', 'min:1', 'max:100000000'],
                'maxDiscountIdr' => ['nullable', 'integer', 'min:1'],
                'minOrderIdr' => ['sometimes', 'integer', 'min:0'],
                'globalQuota' => ['nullable', 'integer', 'min:1'],
                'perUserLimit' => ['sometimes', 'integer', 'min:1'],
                'categoryId' => ['nullable', 'string', 'max:191'],
                'startsAt' => ['required', 'date'],
                'endsAt' => ['required', 'date', 'after:startsAt'],
            ]);
            if ($validator->fails()) {
                return $this->validationError($validator);
            }
            $data = $validator->validated();
            if ($data['type'] === 'PERCENTAGE' && (int) $data['value'] > 100) {
                return response()->json(['error' => 'Diskon persentase maksimal 100%.'], 400);
            }
            $voucher = DB::transaction(function () use ($data, $actor): Voucher {
                $voucher = Voucher::forceCreate([
                    ...$data,
                    'code' => Str::upper(trim($data['code'])),
                    'startsAt' => now()->parse($data['startsAt']),
                    'endsAt' => now()->parse($data['endsAt']),
                    'minOrderIdr' => $data['minOrderIdr'] ?? 0,
                    'perUserLimit' => $data['perUserLimit'] ?? 1,
                    'isActive' => true,
                ]);
                $this->audit($actor, 'VOUCHER_CREATE', 'voucher', (string) $voucher->id, null, $voucher);

                return $voucher;
            });

            return response()->json($voucher, 201);
        }

        if ($section === 'cms') {
            $validator = Validator::make($body, [
                'key' => ['required', 'string', 'min:2', 'max:100', 'regex:/^[a-z0-9._-]+$/'],
                'title' => ['required', 'string', 'min:2', 'max:180'],
                'content' => ['present'],
                'status' => ['sometimes', 'in:DRAFT,PUBLISHED,ARCHIVED'],
            ]);
            if ($validator->fails()) {
                return $this->validationError($validator);
            }
            $data = $validator->validated();
            $status = $data['status'] ?? 'DRAFT';
            $content = DB::transaction(function () use ($data, $status, $actor): CmsContent {
                $content = CmsContent::forceCreate([
                    'key' => $data['key'],
                    'title' => $data['title'],
                    'content' => $data['content'],
                    'status' => $status,
                    'publishedAt' => $status === 'PUBLISHED' ? now() : null,
                ]);
                $this->audit($actor, 'CMS_CONTENT_CREATE', 'cms_content', (string) $content->id, null, $content);

                return $content;
            });

            return response()->json($content, 201);
        }

        return response()->json(['error' => 'Aksi tambah tidak tersedia untuk modul ini.'], 405);
    }

    public function update(
        Request $request,
        string $section,
        LegacyPermissionService $permissions
    ): JsonResponse {
        $actor = $this->authorize($request, $section, $permissions);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }
        $body = $this->jsonBody($request);
        if ($body instanceof JsonResponse) {
            return $body;
        }

        return match ($section) {
            'inventory' => $this->adjustInventory($body, $actor),
            'orders' => $this->updateOrder($body, $actor),
            'vouchers' => $this->updateVoucher($body, $actor),
            'customers' => $this->updateCustomer($body, $actor),
            'reviews' => $this->moderateReview($body, $actor),
            'returns' => $this->updateReturn($body, $actor),
            'support' => $this->updateSupport($body, $actor),
            'cms' => $this->updateCms($body, $actor),
            'staff' => $this->updateStaff($body, $actor),
            'settings' => $this->updateSettings($body, $actor),
            default => response()->json(['error' => 'Aksi ubah tidak tersedia untuk modul ini.'], 405),
        };
    }

    public function destroy(
        Request $request,
        string $section,
        LegacyPermissionService $permissions
    ): JsonResponse {
        if (! in_array($section, ['vouchers', 'cms'], true)) {
            return response()->json(['error' => 'Hapus tidak tersedia untuk modul ini.'], 405);
        }
        $actor = $this->authorize($request, $section, $permissions);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }
        $body = $this->jsonBody($request);
        if ($body instanceof JsonResponse) {
            return $body;
        }
        $validator = Validator::make($body, ['id' => ['required', 'string', 'min:1', 'max:191']]);
        if ($validator->fails()) {
            return $this->validationError($validator);
        }

        if ($section === 'vouchers') {
            $voucher = Voucher::query()->withCount('redemptions')->find($validator->validated()['id']);
            if (! $voucher) {
                return response()->json(['error' => 'Voucher tidak ditemukan.'], 404);
            }
            if ($voucher->redemptions_count > 0) {
                return response()->json([
                    'error' => 'Voucher yang pernah digunakan tidak dapat dihapus. Nonaktifkan saja.',
                ], 409);
            }
            DB::transaction(function () use ($voucher, $actor): void {
                $snapshot = $voucher->toArray();
                $voucher->delete();
                $this->audit($actor, 'VOUCHER_DELETE', 'voucher', (string) $voucher->id, $snapshot, null);
            });

            return response()->json(['deleted' => true]);
        }

        $content = CmsContent::query()->find($validator->validated()['id']);
        if (! $content) {
            return response()->json(['error' => 'Konten tidak ditemukan.'], 404);
        }
        DB::transaction(function () use ($content, $actor): void {
            $snapshot = $content->toArray();
            $content->delete();
            $this->audit($actor, 'CMS_CONTENT_DELETE', 'cms_content', (string) $content->id, $snapshot, null);
        });

        return response()->json(['deleted' => true]);
    }

    private function adjustInventory(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'variantId' => ['required', 'string', 'min:1'],
            'quantityDelta' => ['required', 'integer', 'between:-100000,100000', 'not_in:0'],
            'reason' => ['required', 'string', 'min:4', 'max:300'],
            'lowStockThreshold' => ['sometimes', 'integer', 'min:0', 'max:100000'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator, 'Data penyesuaian stok tidak valid.');
        }
        if (! app(LegacyPermissionService::class)->allows($actor, 'inventory:adjust')) {
            return response()->json(['error' => 'Anda tidak memiliki izin untuk aksi ini.'], 403);
        }
        $data = $validator->validated();
        $result = DB::transaction(function () use ($data, $actor): ?array {
            $inventory = Inventory::query()->where('variantId', $data['variantId'])->lockForUpdate()->first();
            if (! $inventory) {
                return null;
            }
            $next = $inventory->onHandQty + (int) $data['quantityDelta'];
            if ($next < $inventory->reservedQty) {
                return ['conflict' => 'Stok tidak dapat lebih rendah dari jumlah yang direservasi.'];
            }
            $before = $inventory->toArray();
            $inventory->forceFill([
                'onHandQty' => $next,
                'version' => $inventory->version + 1,
                ...array_key_exists('lowStockThreshold', $data)
                    ? ['lowStockThreshold' => $data['lowStockThreshold']]
                    : [],
                'updatedAt' => now(),
            ])->save();
            InventoryMovement::forceCreate([
                'variantId' => $data['variantId'],
                'type' => $data['quantityDelta'] > 0 ? 'RESTOCK' : 'ADJUSTMENT',
                'quantityDelta' => (int) $data['quantityDelta'],
                'balanceAfter' => $next,
                'reason' => $data['reason'],
                'actorId' => $actor->getKey(),
            ]);
            $this->audit($actor, 'INVENTORY_ADJUST', 'product_variant', $data['variantId'], $before, [
                'onHandQty' => $next,
                'quantityDelta' => (int) $data['quantityDelta'],
                'reason' => $data['reason'],
            ]);

            return ['onHandQty' => $next, 'reservedQty' => $inventory->reservedQty];
        });
        if ($result === null) {
            return response()->json(['error' => 'Varian stok tidak ditemukan.'], 404);
        }
        if (isset($result['conflict'])) {
            return response()->json(['error' => $result['conflict']], 409);
        }

        return response()->json($result);
    }

    private function updateOrder(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'orderNumber' => ['required', 'string', 'min:1'],
            'nextStatus' => ['required', 'in:DIPROSES,DIKIRIM,SELESAI'],
            'reason' => ['required', 'string', 'min:4', 'max:300'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator, 'Perubahan pesanan tidak valid.');
        }
        if (! app(LegacyPermissionService::class)->allows($actor, 'order:update_status')) {
            return response()->json(['error' => 'Anda tidak memiliki izin untuk aksi ini.'], 403);
        }
        $data = $validator->validated();

        return DB::transaction(function () use ($data, $actor): JsonResponse {
            $order = Order::query()->where('orderNumber', $data['orderNumber'])
                ->with('shipment')->lockForUpdate()->first();
            if (! $order) {
                return response()->json(['error' => 'Pesanan tidak ditemukan.'], 404);
            }
            if (! OrderStateMachine::canTransition($order->status, $data['nextStatus'], 'ADMIN')) {
                return response()->json(['error' => 'Transisi status pesanan tidak sah.'], 409);
            }
            if ($data['nextStatus'] === 'DIPROSES' && $order->status !== 'DIBAYAR') {
                return response()->json(['error' => 'Status pesanan berubah oleh proses lain.'], 409);
            }
            if ($data['nextStatus'] === 'DIKIRIM'
                && ($order->status !== 'DIPROSES' || ! $order->shipment?->waybillNumber)) {
                return response()->json([
                    'error' => 'Tambahkan nomor resi sebelum mengubah status menjadi dikirim.',
                ], 409);
            }

            $before = $order->status;
            $order->forceFill([
                'status' => $data['nextStatus'],
                ...($data['nextStatus'] === 'SELESAI' ? ['completedAt' => now()] : []),
            ])->save();
            OrderStatusHistory::forceCreate([
                'orderId' => $order->id,
                'fromStatus' => $before,
                'toStatus' => $data['nextStatus'],
                'reason' => $data['reason'],
                'source' => 'ADMIN',
                'actorId' => $actor->getKey(),
            ]);
            $this->audit(
                $actor,
                'ORDER_STATUS_UPDATE',
                'order',
                (string) $order->id,
                $before,
                $data
            );

            return response()->json([
                'orderNumber' => $order->orderNumber,
                'status' => $order->status,
            ]);
        });
    }

    private function updateVoucher(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'id' => ['required', 'string', 'min:1'],
            'isActive' => ['sometimes', 'boolean'],
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'value' => ['sometimes', 'integer', 'min:1', 'max:100000000'],
            'minOrderIdr' => ['sometimes', 'integer', 'min:0'],
            'globalQuota' => ['nullable', 'integer', 'min:1'],
            'perUserLimit' => ['sometimes', 'integer', 'min:1'],
            'startsAt' => ['sometimes', 'date'],
            'endsAt' => ['sometimes', 'date'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator, 'Data voucher tidak valid.');
        }
        $data = $validator->validated();
        $voucher = Voucher::query()->find($data['id']);
        if (! $voucher) {
            return response()->json(['error' => 'Voucher tidak ditemukan.'], 404);
        }
        $before = $voucher->toArray();
        $updates = collect($data)->except('id')->all();
        foreach (['startsAt', 'endsAt'] as $field) {
            if (isset($updates[$field])) {
                $updates[$field] = now()->parse($updates[$field]);
            }
        }
        $voucher->forceFill($updates)->save();
        $this->audit($actor, 'VOUCHER_UPDATE', 'voucher', (string) $voucher->id, $before, $voucher);

        return response()->json($voucher);
    }

    private function updateCustomer(array $body, User $actor): JsonResponse
    {
        if (! app(LegacyPermissionService::class)->allows($actor, 'customer:manage')) {
            return response()->json(['error' => 'Anda tidak memiliki izin untuk aksi ini.'], 403);
        }
        $validator = Validator::make($body, [
            'id' => ['required', 'string', 'min:1'],
            'banned' => ['required', 'boolean'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator, 'Data status pelanggan tidak valid.');
        }
        $user = User::query()->where('roleKey', 'CUSTOMER')->find($validator->validated()['id']);
        if (! $user) {
            return response()->json(['error' => 'Pelanggan tidak ditemukan.'], 404);
        }
        $before = $user->only(['id', 'name', 'email', 'banned']);
        $user->forceFill([
            'banned' => (bool) $validator->validated()['banned'],
            'bannedReason' => $validator->validated()['banned'] ? 'Dibatasi melalui admin' : null,
        ])->save();
        $this->audit($actor, 'CUSTOMER_ACCESS_UPDATE', 'user', (string) $user->id, $before, $user->only(['id', 'name', 'email', 'banned']));

        return response()->json($user->only(['id', 'name', 'email', 'banned']));
    }

    private function moderateReview(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'id' => ['required', 'string', 'min:1'],
            'status' => ['required', 'in:APPROVED,REJECTED'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator, 'Status moderasi tidak valid.');
        }
        $review = ProductReview::query()->find($validator->validated()['id']);
        if (! $review) {
            return response()->json(['error' => 'Review tidak ditemukan.'], 404);
        }
        $before = $review->toArray();
        $review->forceFill([
            'status' => $validator->validated()['status'],
            'moderatedById' => $actor->getKey(),
            'moderatedAt' => now(),
        ])->save();
        $this->audit($actor, 'REVIEW_MODERATE', 'product_review', (string) $review->id, $before, $review);

        return response()->json($review);
    }

    private function updateReturn(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'id' => ['required', 'string', 'min:1'],
            'status' => ['required', 'in:DISETUJUI,DITOLAK,BARANG_DITERIMA,REFUND_DIPROSES,SELESAI'],
            'adminNote' => ['nullable', 'string', 'max:2000'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator, 'Perubahan retur tidak valid.');
        }
        $data = $validator->validated();
        if (in_array($data['status'], ['REFUND_DIPROSES', 'SELESAI'], true)) {
            return response()->json([
                'error' => 'Pemrosesan refund harus dilakukan melalui provider pembayaran.',
            ], 409);
        }
        $return = ReturnRequest::query()->find($data['id']);
        if (! $return) {
            return response()->json(['error' => 'Permintaan retur tidak ditemukan.'], 404);
        }
        $before = $return->toArray();
        $return->forceFill([
            'status' => $data['status'],
            'adminNote' => $data['adminNote'] ?? null,
            'resolvedById' => $actor->getKey(),
            'resolvedAt' => now(),
        ])->save();
        $this->audit($actor, 'RETURN_REVIEW', 'return_request', (string) $return->id, $before, $return);

        return response()->json($return);
    }

    private function updateSupport(array $body, User $actor): JsonResponse
    {
        if (! app(LegacyPermissionService::class)->allows($actor, 'customer:manage')) {
            return response()->json(['error' => 'Anda tidak memiliki izin untuk aksi ini.'], 403);
        }
        $validator = Validator::make($body, [
            'id' => ['required', 'string', 'min:1'],
            'status' => ['sometimes', 'in:OPEN,IN_PROGRESS,RESOLVED,CLOSED'],
            'priority' => ['sometimes', 'in:LOW,NORMAL,HIGH,URGENT'],
            'reply' => ['sometimes', 'string', 'min:2', 'max:5000'],
        ]);
        if ($validator->fails() || ! array_intersect(['status', 'priority', 'reply'], array_keys($body))) {
            return $this->validationError($validator, 'Perubahan tiket tidak valid.');
        }
        $ticket = SupportTicket::query()->find($validator->validated()['id']);
        if (! $ticket) {
            return response()->json(['error' => 'Tiket tidak ditemukan.'], 404);
        }
        $data = $validator->validated();
        if (isset($data['status']) || isset($data['priority'])) {
            $ticket->forceFill([
                ...array_intersect_key($data, array_flip(['status', 'priority'])),
                'assigneeId' => $actor->getKey(),
            ])->save();
        }
        if (! empty($data['reply'])) {
            SupportTicketMessage::forceCreate([
                'ticketId' => $ticket->id,
                'senderId' => $actor->getKey(),
                'senderName' => $actor->name,
                'senderEmail' => $actor->email,
                'body' => $data['reply'],
                'isStaff' => true,
            ]);
        }

        return response()->json(['updated' => true]);
    }

    private function updateCms(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'id' => ['required', 'string', 'min:1'],
            'title' => ['sometimes', 'string', 'min:2', 'max:180'],
            'content' => ['sometimes'],
            'status' => ['sometimes', 'in:DRAFT,PUBLISHED,ARCHIVED'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator, 'Perubahan konten tidak valid.');
        }
        $content = CmsContent::query()->find($validator->validated()['id']);
        if (! $content) {
            return response()->json(['error' => 'Konten tidak ditemukan.'], 404);
        }
        $data = $validator->validated();
        $before = $content->toArray();
        $updates = collect($data)->except('id')->all();
        if (array_key_exists('status', $updates)) {
            $updates['publishedAt'] = $updates['status'] === 'PUBLISHED' ? now() : null;
        }
        $content->forceFill($updates)->save();
        $this->audit($actor, 'CMS_CONTENT_UPDATE', 'cms_content', (string) $content->id, $before, $content);

        return response()->json($content);
    }

    private function updateStaff(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'id' => ['required', 'string', 'min:1'],
            'roleKey' => ['sometimes', 'in:ADMIN,SUPER_ADMIN'],
            'banned' => ['sometimes', 'boolean'],
        ]);
        if (
            $validator->fails()
            || ! array_intersect(['roleKey', 'banned'], array_keys($validator->validated()))
        ) {
            return $this->validationError($validator, 'Perubahan staf tidak valid.');
        }
        $data = $validator->validated();
        $staff = User::query()->whereIn('roleKey', ['ADMIN', 'SUPER_ADMIN'])->find($data['id']);
        if (! $staff) {
            return response()->json(['error' => 'Staf tidak ditemukan.'], 404);
        }
        if ($staff->roleKey === 'SUPER_ADMIN' && ($actor->role?->key ?? $actor->roleKey) !== 'SUPER_ADMIN') {
            return response()->json(['error' => 'Admin tidak dapat mengubah akun Super Admin.'], 403);
        }
        $before = $staff->only(['id', 'name', 'email', 'roleKey', 'banned']);
        $staff->forceFill(array_intersect_key($data, array_flip(['roleKey', 'banned'])))->save();
        if (($data['banned'] ?? false) === true) {
            AuthSession::query()->where('userId', $staff->id)->delete();
        }
        $after = $staff->only(['id', 'name', 'email', 'roleKey', 'banned']);
        $this->audit($actor, 'STAFF_ACCESS_UPDATE', 'user', (string) $staff->id, $before, $after);

        return response()->json($after);
    }

    private function updateSettings(array $body, User $actor): JsonResponse
    {
        $validator = Validator::make($body, [
            'storeName' => ['sometimes', 'string', 'min:2', 'max:160'],
            'logoUrl' => ['nullable', 'url', 'max:2000'],
            'faviconUrl' => ['nullable', 'url', 'max:2000'],
            'businessAddress' => ['nullable', 'string', 'max:1000'],
            'contactPhone' => ['nullable', 'string', 'max:40'],
            'contactEmail' => ['nullable', 'email', 'max:191'],
            'socialLinks' => ['sometimes', 'array'],
            'currency' => ['sometimes', 'string', 'size:3'],
            'timezone' => ['sometimes', 'string', 'min:3', 'max:80'],
            'shippingPolicy' => ['nullable', 'string', 'max:5000'],
            'returnPolicy' => ['nullable', 'string', 'max:5000'],
            'taxEnabled' => ['sometimes', 'boolean'],
            'taxRatePercent' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'seoTitle' => ['nullable', 'string', 'max:160'],
            'seoDescription' => ['nullable', 'string', 'max:300'],
        ]);
        if ($validator->fails() || $validator->validated() === []) {
            return $this->validationError($validator, 'Data pengaturan tidak valid.');
        }
        $data = $validator->validated();
        $settings = StoreSettings::query()->first();
        $before = $settings?->toArray();
        $settings ??= new StoreSettings;
        $settings->forceFill([
            ...($settings->exists ? [] : [
                'id' => 'singleton',
                'storeName' => 'M1 Footwear',
                'currency' => 'IDR',
                'timezone' => 'Asia/Jakarta',
            ]),
            ...$data,
            'updatedById' => $actor->getKey(),
            'updatedAt' => now(),
        ])->save();
        $this->audit($actor, 'STORE_SETTINGS_UPDATE', 'store_settings', (string) $settings->id, $before, $settings);

        return response()->json($settings);
    }

    private function authorize(
        Request $request,
        string $section,
        LegacyPermissionService $permissions
    ): User|JsonResponse {
        $permission = self::SECTION_PERMISSIONS[$section] ?? null;
        if ($permission === null) {
            return response()->json(['error' => 'Modul admin tidak ditemukan.'], 404);
        }
        $actor = $request->attributes->get('better_auth.user');
        if (! $actor instanceof User) {
            return response()->json(['error' => 'Autentikasi diperlukan.'], 401);
        }
        if (! $permissions->allows($actor, $permission)) {
            return response()->json(['error' => 'Anda tidak memiliki izin untuk aksi ini.'], 403);
        }

        return $actor;
    }

    private function jsonBody(Request $request): array|JsonResponse
    {
        try {
            $body = json_decode($request->getContent(), true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return response()->json(['error' => 'Body JSON tidak valid.'], 400);
        }

        return is_array($body) ? $body : response()->json(['error' => 'Body JSON tidak valid.'], 400);
    }

    private function validationError($validator, ?string $fallback = null): JsonResponse
    {
        return response()->json([
            'error' => $validator->errors()->first() ?: ($fallback ?? 'Data tidak valid.'),
        ], 400);
    }

    private function audit(
        User $actor,
        string $action,
        string $entityType,
        string $entityId,
        mixed $before,
        mixed $after
    ): void {
        AuditLog::forceCreate([
            'actorId' => $actor->getKey(),
            'actorEmail' => $actor->email,
            'actorRole' => $actor->role?->key ?? $actor->roleKey,
            'action' => $action,
            'entityType' => $entityType,
            'entityId' => $entityId,
            'before' => $before instanceof Model ? $before->toArray() : $before,
            'after' => $after instanceof Model ? $after->toArray() : $after,
        ]);
    }
}
