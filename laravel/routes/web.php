<?php

use App\Http\Controllers\WebPageController;
use Illuminate\Support\Facades\Route;

Route::get('/', [WebPageController::class, 'home']);
Route::get('/katalog', [WebPageController::class, 'catalog']);
Route::get('/produk/{slug}', [WebPageController::class, 'product']);

$legacyPages = [
    '/keranjang' => 'keranjang/page',
    '/checkout' => 'checkout/page',
    '/wishlist' => 'wishlist/page',
    '/akun' => 'akun/page',
    '/akun/pesanan' => 'akun/pesanan/page',
    '/masuk' => 'masuk/page',
    '/daftar' => 'daftar/page',
    '/lupa-password' => 'lupa-password/page',
    '/reset-password' => 'reset-password/page',
    '/lacak-pesanan' => 'lacak-pesanan/page',
    '/faq' => 'faq/page',
    '/design-system' => 'design-system/page',
    '/panduan-ukuran' => 'panduan-ukuran/page',
    '/kebijakan-pengiriman' => 'kebijakan-pengiriman/page',
    '/kebijakan-retur' => 'kebijakan-retur/page',
    '/kebijakan-pengiriman-retur' => 'kebijakan-pengiriman-retur/page',
    '/kebijakan-privasi' => 'kebijakan-privasi/page',
    '/syarat-ketentuan' => 'syarat-ketentuan/page',
    '/admin' => 'admin/page',
    '/admin/dashboard' => 'admin/dashboard/page',
    '/admin/catalog' => 'admin/catalog/page',
    '/admin/login' => 'admin/login/page',
    '/pesanan/{orderNumber}' => 'pesanan/[orderNumber]/page',
];

foreach ($legacyPages as $uri => $page) {
    Route::get($uri, [WebPageController::class, 'legacy'])
        ->defaults('legacyPage', $page);
}

Route::get('/admin/{section}', [WebPageController::class, 'adminSection'])
    ->where('section', '[a-z-]+');
