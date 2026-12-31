<?php

use App\Http\Controllers\Api\AdminCatalogController;
use App\Http\Controllers\Api\AdminOverviewController;
use App\Http\Controllers\Api\AdminProductController;
use App\Http\Controllers\Api\AdminSectionController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\EngagementController;
use App\Http\Controllers\Api\OperationsController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentWebhookController;
use App\Http\Controllers\Api\ShippingController;
use App\Http\Controllers\Api\VoucherController;
use App\Http\Controllers\Api\WishlistController;
use App\Http\Middleware\ResolveBetterAuthSession;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->middleware('throttle:10,1')->group(function (): void {
    Route::post('/sign-up/email', [AuthController::class, 'signUp'])->middleware('throttle:5,1');
    Route::post('/sign-in/email', [AuthController::class, 'signIn'])->middleware('throttle:5,1');
    Route::post('/sign-out', [AuthController::class, 'signOut']);
    Route::post('/request-password-reset', [AuthController::class, 'requestPasswordReset'])
        ->middleware('throttle:5,1');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('throttle:5,1');
    Route::get('/get-session', [AuthController::class, 'getSession'])
        ->middleware(ResolveBetterAuthSession::class);
});

Route::middleware(ResolveBetterAuthSession::class)->group(function (): void {
    Route::get('/cart', [CartController::class, 'show']);
    Route::post('/cart/items', [CartController::class, 'addItem'])->middleware('throttle:30,1');
    Route::patch('/cart/items/{itemId}', [CartController::class, 'updateItem']);
    Route::delete('/cart/items/{itemId}', [CartController::class, 'removeItem']);
    Route::post('/cart/merge', [CartController::class, 'merge'])->middleware('auth.required');

    Route::post('/checkout', [CheckoutController::class, 'store'])->middleware('throttle:10,1');
    Route::post('/shipping/estimate', [ShippingController::class, 'estimate'])->middleware('throttle:20,1');
    Route::post('/vouchers/validate', [VoucherController::class, 'validateCode'])->middleware('throttle:20,1');
    Route::get('/search/suggest', [CatalogController::class, 'searchSuggest']);
    Route::post('/newsletter', [EngagementController::class, 'newsletter'])->middleware('throttle:10,1');
    Route::post('/restock-notifications', [EngagementController::class, 'restock'])
        ->middleware('throttle:10,1');
    Route::post('/returns', [EngagementController::class, 'returnRequest'])->middleware('throttle:10,1');
    Route::post('/reviews', [EngagementController::class, 'review'])
        ->middleware(['auth.required', 'throttle:10,1']);

    Route::post('/webhooks/midtrans', [PaymentWebhookController::class, 'midtrans']);
    Route::get('/health', [OperationsController::class, 'health']);
    Route::match(['get', 'post'], '/internal/cron/release-expired-reservations', [
        OperationsController::class,
        'releaseExpiredReservations',
    ]);

    Route::get('/orders', [OrderController::class, 'index'])->middleware('auth.required');
    Route::get('/orders/{orderNumber}', [OrderController::class, 'show']);
    Route::post('/orders/{orderNumber}/cancel', [OrderController::class, 'cancel'])->middleware('throttle:10,1');

    Route::get('/wishlist', [WishlistController::class, 'index'])->middleware('auth.required');
    Route::post('/wishlist', [WishlistController::class, 'store'])
        ->middleware(['auth.required', 'throttle:30,1']);
    Route::delete('/wishlist/{productId}', [WishlistController::class, 'destroy'])
        ->middleware('auth.required');

    Route::get('/admin/session', static function (Request $request) {
        $user = $request->attributes->get('better_auth.user');
        if (! $user instanceof User) {
            return response()->json([
                'authenticated' => false,
                'isAdmin' => false,
                'error' => 'Autentikasi diperlukan.',
            ], 401);
        }

        $roleKey = $user->role?->key ?? $user->roleKey;
        $isAdmin = in_array($roleKey, ['ADMIN', 'SUPER_ADMIN'], true);

        return response()->json([
            'authenticated' => true,
            'isAdmin' => $isAdmin,
            'roleKey' => $roleKey,
        ])->header('Cache-Control', 'no-store');
    });

    Route::get('/admin/overview', [AdminOverviewController::class, 'index'])
        ->middleware('permission:report:read');
    Route::get('/admin/catalog', [AdminCatalogController::class, 'index'])
        ->middleware('permission:catalog:read');
    Route::post('/admin/products', [AdminProductController::class, 'store'])
        ->middleware(['permission:catalog:write', 'throttle:30,1']);
    Route::patch('/admin/products/{productId}', [AdminProductController::class, 'update'])
        ->middleware('permission:catalog:write');
    Route::delete('/admin/products/{productId}', [AdminProductController::class, 'destroy'])
        ->middleware('permission:catalog:write');
    Route::post('/admin/products/{productId}/images', [AdminProductController::class, 'addImage'])
        ->middleware(['permission:catalog:write', 'throttle:30,1']);
    Route::patch('/admin/products/{productId}/images/{imageId}', [AdminProductController::class, 'updateImage'])
        ->middleware('permission:catalog:write');
    Route::delete('/admin/products/{productId}/images/{imageId}', [AdminProductController::class, 'deleteImage'])
        ->middleware('permission:catalog:write');
    Route::get('/admin/{section}', [AdminSectionController::class, 'index']);
    Route::post('/admin/{section}', [AdminSectionController::class, 'store'])
        ->middleware('throttle:30,1');
    Route::patch('/admin/{section}', [AdminSectionController::class, 'update'])
        ->middleware('throttle:30,1');
    Route::delete('/admin/{section}', [AdminSectionController::class, 'destroy'])
        ->middleware('throttle:30,1');
});
