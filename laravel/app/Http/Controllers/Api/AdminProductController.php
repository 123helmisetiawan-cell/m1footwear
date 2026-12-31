<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;
use App\Services\LegacyPermissionService;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AdminProductController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), $this->productRules(false));
        if ($validator->fails()) {
            return $this->validationError($validator->errors()->first());
        }
        $actor = $this->actor($request);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }

        $data = $validator->validated();
        try {
            $product = DB::transaction(function () use ($data, $actor): Product {
                $product = Product::forceCreate([
                    ...$data,
                    'publishedAt' => ($data['isPublished'] ?? false) ? now() : null,
                    'weightGrams' => $data['weightGrams'] ?? 900,
                    'isActive' => $data['isActive'] ?? true,
                    'isPublished' => $data['isPublished'] ?? false,
                    'isNewArrival' => $data['isNewArrival'] ?? false,
                    'isFeatured' => $data['isFeatured'] ?? false,
                    'isFeaturedBestSeller' => $data['isFeaturedBestSeller'] ?? false,
                ]);
                $this->audit($actor, 'PRODUCT_CREATE', $product->id, null, $data);

                return $product;
            });
        } catch (QueryException $exception) {
            if ($this->isDuplicateKey($exception)) {
                return $this->validationError('Slug atau SKU prefix sudah digunakan.', 409);
            }
            throw $exception;
        }

        return response()->json($product, 201);
    }

    public function update(Request $request, string $productId): JsonResponse
    {
        $validator = Validator::make($request->all(), $this->productRules(true));
        if ($validator->fails()) {
            return $this->validationError($validator->errors()->first());
        }
        $data = $validator->validated();
        if ($data === []) {
            return $this->validationError('Masukkan setidaknya satu perubahan produk.');
        }
        $actor = $this->actor($request);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }

        try {
            $product = DB::transaction(function () use ($productId, $data, $actor): ?Product {
                $product = Product::query()->whereKey($productId)->lockForUpdate()->first();
                if (! $product) {
                    return null;
                }
                $before = $product->toArray();
                $wasPublishedAt = $product->publishedAt;
                $isPublished = (bool) ($data['isPublished'] ?? $product->isPublished);
                $product->forceFill([
                    ...$data,
                    'publishedAt' => $isPublished
                        ? ($wasPublishedAt ?? now())
                        : null,
                ])->save();
                $this->audit($actor, 'PRODUCT_UPDATE', $productId, $before, $data);

                return $product;
            });
        } catch (QueryException $exception) {
            if ($this->isDuplicateKey($exception)) {
                return $this->validationError('Slug atau SKU prefix sudah digunakan.', 409);
            }
            throw $exception;
        }

        if (! $product) {
            return response()->json(['error' => 'Produk tidak ditemukan.'], 404);
        }

        return response()->json($product);
    }

    public function destroy(Request $request, string $productId): JsonResponse
    {
        $actor = $this->actor($request);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }
        $product = Product::query()->withCount('variants')->find($productId);
        if (! $product) {
            return response()->json(['error' => 'Produk tidak ditemukan.'], 404);
        }

        $before = ['id' => $product->id, 'name' => $product->name];
        $hasVariants = $product->variants_count > 0;
        DB::transaction(function () use ($product, $hasVariants, $actor, $before): void {
            if ($hasVariants) {
                $product->forceFill([
                    'isActive' => false,
                    'isPublished' => false,
                    'publishedAt' => null,
                ])->save();
            } else {
                $product->delete();
            }
            $this->audit($actor, 'PRODUCT_DELETE', (string) $product->id, $before, null);
        });

        return response()->json(['deleted' => ! $hasVariants, 'archived' => $hasVariants]);
    }

    public function addImage(Request $request, string $productId): JsonResponse
    {
        $actor = $this->actor($request);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }
        if (! Product::query()->whereKey($productId)->exists()) {
            return response()->json(['error' => 'Produk tidak ditemukan.'], 404);
        }

        $input = $this->imageInput($request, false);
        if ($input instanceof JsonResponse) {
            return $input;
        }
        $file = $request->file('file');
        if ($file instanceof UploadedFile) {
            $url = $this->storeImage($file);
            if ($url instanceof JsonResponse) {
                return $url;
            }
            $input['url'] = $url;
        }

        $image = DB::transaction(function () use ($productId, $input): ProductImage {
            if ($input['isPrimary'] ?? false) {
                ProductImage::query()->where('productId', $productId)
                    ->where('isPrimary', true)->update(['isPrimary' => false]);
            }
            $image = ProductImage::forceCreate([
                'productId' => $productId,
                ...$input,
            ]);

            return $image;
        });

        return response()->json($image, 201);
    }

    public function updateImage(Request $request, string $productId, string $imageId): JsonResponse
    {
        $actor = $this->actor($request);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }
        $image = ProductImage::query()->where('productId', $productId)->find($imageId);
        if (! $image) {
            return response()->json(['error' => 'Foto tidak ditemukan.'], 404);
        }

        $updates = $this->imageInput($request, true);
        if ($updates instanceof JsonResponse) {
            return $updates;
        }
        $file = $request->file('file');
        if ($file instanceof UploadedFile && $file->getSize() > 0) {
            $url = $this->storeImage($file);
            if ($url instanceof JsonResponse) {
                return $url;
            }
            $updates['url'] = $url;
        }
        if ($updates === []) {
            return $this->validationError('Data foto tidak valid.');
        }

        $oldUrl = $image->url;
        $updated = DB::transaction(function () use ($image, $updates, $productId): ProductImage {
            if ($updates['isPrimary'] ?? false) {
                ProductImage::query()->where('productId', $productId)
                    ->where('isPrimary', true)->whereKeyNot($image->id)
                    ->update(['isPrimary' => false]);
            }
            $image->forceFill($updates)->save();

            return $image;
        });
        if (isset($updates['url']) && $updates['url'] !== $oldUrl) {
            $this->deleteManagedImage($oldUrl);
        }

        return response()->json($updated);
    }

    public function deleteImage(Request $request, string $productId, string $imageId): JsonResponse
    {
        $actor = $this->actor($request);
        if ($actor instanceof JsonResponse) {
            return $actor;
        }
        $image = ProductImage::query()->where('productId', $productId)->find($imageId);
        if (! $image) {
            return response()->json(['error' => 'Foto tidak ditemukan.'], 404);
        }
        $url = $image->url;
        $image->delete();
        $this->deleteManagedImage($url);

        return response()->json(['deleted' => true]);
    }

    private function productRules(bool $update): array
    {
        $required = $update ? 'sometimes' : 'required';

        return [
            'name' => [$required, 'string', 'min:2', 'max:160'],
            'slug' => [$required, 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'max:191'],
            'skuPrefix' => [$required, 'regex:/^[A-Z0-9-]+$/', 'min:2', 'max:30'],
            'categoryId' => [$required, 'string', 'exists:category,id'],
            'shortDescription' => ['nullable', 'string', 'max:300'],
            'description' => [$required, 'string', 'min:10', 'max:5000'],
            'material' => ['nullable', 'string', 'max:300'],
            'construction' => ['nullable', 'string', 'max:300'],
            'careInstructions' => ['nullable', 'string', 'max:300'],
            'fitNote' => ['nullable', 'string', 'max:300'],
            'basePriceIdr' => [$required, 'integer', 'min:0', 'max:100000000'],
            'compareAtPriceIdr' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'weightGrams' => ['sometimes', 'integer', 'min:1', 'max:100000'],
            'isActive' => ['sometimes', 'boolean'],
            'isPublished' => ['sometimes', 'boolean'],
            'isNewArrival' => ['sometimes', 'boolean'],
            'isFeatured' => ['sometimes', 'boolean'],
            'isFeaturedBestSeller' => ['sometimes', 'boolean'],
            'bestSellerRank' => ['nullable', 'integer', 'min:1', 'max:100'],
            'seoTitle' => ['nullable', 'string', 'max:160'],
            'seoDescription' => ['nullable', 'string', 'max:300'],
        ];
    }

    private function imageInput(Request $request, bool $partial): array|JsonResponse
    {
        $form = $request->all();
        if ($request->hasFile('file')) {
            $form['url'] = '/uploads/products/pending';
        }
        if ($request->has('isPrimary')) {
            $form['isPrimary'] = in_array($request->input('isPrimary'), [true, 'true', 'on', '1', 1], true);
        }
        $validator = Validator::make($form, [
            'url' => [$partial ? 'sometimes' : 'required', 'string', 'min:1', 'max:2000'],
            'altText' => [$partial ? 'sometimes' : 'required', 'string', 'min:2', 'max:300'],
            'angle' => ['nullable', 'string', 'max:80'],
            'colorId' => ['nullable', 'string', 'exists:color,id'],
            'isPrimary' => [$partial ? 'sometimes' : 'sometimes', 'boolean'],
            'sortOrder' => ['sometimes', 'integer', 'min:0', 'max:999'],
        ]);
        if ($validator->fails()) {
            return $this->validationError($validator->errors()->first());
        }

        $data = $validator->validated();
        if (! $partial) {
            $data['isPrimary'] ??= false;
            $data['sortOrder'] ??= 0;
        }
        if ($request->hasFile('file')) {
            unset($data['url']);
        }

        return $data;
    }

    private function storeImage(UploadedFile $file): string|JsonResponse
    {
        if ($file->getSize() > 5 * 1024 * 1024) {
            return $this->validationError('Ukuran foto maksimal 5 MB.');
        }
        $extensions = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/avif' => 'avif',
        ];
        $extension = $extensions[$file->getMimeType()] ?? null;
        if ($extension === null) {
            return $this->validationError('Format foto harus JPG, PNG, WebP, atau AVIF.');
        }

        $directory = public_path('uploads/products');
        if (! is_dir($directory) && ! mkdir($directory, 0755, true) && ! is_dir($directory)) {
            throw new \RuntimeException('Direktori upload produk tidak dapat dibuat.');
        }
        $filename = Str::uuid().'.'.$extension;
        $file->move($directory, $filename);

        return '/uploads/products/'.$filename;
    }

    private function deleteManagedImage(string $url): void
    {
        $prefix = '/uploads/products/';
        if (! str_starts_with($url, $prefix)) {
            return;
        }
        $filename = substr($url, strlen($prefix));
        if ($filename === '' || basename($filename) !== $filename) {
            return;
        }
        $path = public_path($prefix.$filename);
        if (is_file($path) && ! unlink($path)) {
            Log::warning('File gambar produk tidak dapat dihapus.', ['url' => $url]);
        }
    }

    private function actor(Request $request): User|JsonResponse
    {
        $actor = $request->attributes->get('better_auth.user');
        if (! $actor instanceof User) {
            return response()->json(['error' => 'Autentikasi diperlukan.'], 401);
        }
        if (! app(LegacyPermissionService::class)->allows($actor, 'catalog:write')) {
            return response()->json(['error' => 'Anda tidak memiliki izin untuk aksi ini.'], 403);
        }

        return $actor;
    }

    private function audit(User $actor, string $action, string $entityId, mixed $before, mixed $after): void
    {
        AuditLog::forceCreate([
            'actorId' => $actor->getKey(),
            'actorEmail' => $actor->email,
            'actorRole' => $actor->role?->key ?? $actor->roleKey,
            'action' => $action,
            'entityType' => 'product',
            'entityId' => $entityId,
            'before' => $before,
            'after' => $after,
        ]);
    }

    private function isDuplicateKey(QueryException $exception): bool
    {
        return (int) ($exception->errorInfo[1] ?? 0) === 1062;
    }

    private function validationError(string $message, int $status = 400): JsonResponse
    {
        return response()->json(['error' => $message], $status);
    }
}
