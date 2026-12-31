<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\CatalogService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response;

class WebPageController extends Controller
{
    private const ADMIN_SECTIONS = [
        'inventory',
        'orders',
        'vouchers',
        'customers',
        'reviews',
        'returns',
        'support',
        'cms',
        'staff',
        'settings',
        'audit',
        'reports',
    ];

    /**
     * @var array<string, string>
     */
    private const PAGE_TITLES = [
        'akun/page' => 'Akun Saya',
        'akun/pesanan/page' => 'Riwayat Pesanan',
        'admin/catalog/page' => 'Katalog Admin',
        'admin/dashboard/page' => 'Dashboard Admin',
        'admin/login/page' => 'Masuk Admin',
        'admin/page' => 'Dashboard Admin',
        'checkout/page' => 'Checkout',
        'daftar/page' => 'Buat Akun',
        'design-system/page' => 'Design System',
        'faq/page' => 'Pertanyaan Umum',
        'kebijakan-pengiriman/page' => 'Kebijakan Pengiriman',
        'kebijakan-pengiriman-retur/page' => 'Pengiriman dan Retur',
        'kebijakan-privasi/page' => 'Kebijakan Privasi',
        'kebijakan-retur/page' => 'Kebijakan Retur',
        'keranjang/page' => 'Keranjang Belanja',
        'lacak-pesanan/page' => 'Lacak Pesanan',
        'lupa-password/page' => 'Lupa Kata Sandi',
        'masuk/page' => 'Masuk',
        'panduan-ukuran/page' => 'Panduan Ukuran',
        'pesanan/[orderNumber]/page' => 'Detail Pesanan',
        'reset-password/page' => 'Atur Ulang Kata Sandi',
        'syarat-ketentuan/page' => 'Syarat dan Ketentuan',
        'wishlist/page' => 'Wishlist',
    ];

    public function home(CatalogService $catalog): Response
    {
        return Inertia::render('Home', [
            ...$catalog->homepageCollections(),
            'heroModelUrl' => is_file(public_path('models/m1-hero.glb'))
                ? '/models/m1-hero.glb'
                : null,
        ]);
    }

    public function catalog(Request $request, CatalogService $catalog): Response
    {
        $filters = Validator::make($request->query(), [
            'q' => ['nullable', 'string', 'max:80'],
            'kategori' => ['nullable', 'string', 'max:191'],
            'warna' => ['nullable', 'string', 'max:191'],
            'ukuran' => ['nullable', 'string', 'max:32'],
            'min' => ['nullable', 'numeric', 'min:0', 'max:2147483647'],
            'max' => ['nullable', 'numeric', 'min:0', 'max:2147483647'],
            'stok' => ['nullable', 'in:0,1'],
            'sort' => ['nullable', 'string', 'in:terbaru,harga-terendah,harga-tertinggi,populer'],
            'page' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ])->validate();

        $result = $catalog->query([
            'q' => $filters['q'] ?? null,
            'category' => $filters['kategori'] ?? null,
            'color' => $filters['warna'] ?? null,
            'size' => $filters['ukuran'] ?? null,
            'minPrice' => isset($filters['min']) ? (int) $filters['min'] : null,
            'maxPrice' => isset($filters['max']) ? (int) $filters['max'] : null,
            'inStockOnly' => ($filters['stok'] ?? '') === '1',
            'sort' => $filters['sort'] ?? 'terbaru',
            'page' => (int) ($filters['page'] ?? 1),
            'pageSize' => 9,
        ]);

        return Inertia::render('Catalog', [
            'result' => $result,
            'initialQuery' => [
                'q' => $filters['q'] ?? '',
                'category' => $filters['kategori'] ?? '',
                'color' => $filters['warna'] ?? '',
                'size' => $filters['ukuran'] ?? '',
                'minPrice' => isset($filters['min']) ? (string) $filters['min'] : '',
                'maxPrice' => isset($filters['max']) ? (string) $filters['max'] : '',
                'inStockOnly' => ($filters['stok'] ?? '') === '1',
                'sort' => $filters['sort'] ?? 'terbaru',
            ],
        ]);
    }

    public function product(string $slug, CatalogService $catalog): Response
    {
        $detail = $catalog->getBySlug($slug);
        abort_if($detail['product'] === null, 404);
        $catalogResult = $catalog->query(['pageSize' => 24]);

        return Inertia::render('Product', [
            'product' => $detail['product'],
            'related' => $detail['related'],
            'catalogLookup' => $catalogResult['items'],
        ]);
    }

    public function adminSection(string $section): Response
    {
        abort_unless(in_array($section, self::ADMIN_SECTIONS, true), 404);

        return Inertia::render('AdminSection', ['section' => $section]);
    }

    public function legacy(Request $request): Response
    {
        $page = $request->route('legacyPage');
        abort_unless(is_string($page) && isset(self::PAGE_TITLES[$page]), 404);

        return Inertia::render('LegacyPage', [
            'legacyPage' => $page,
            'pageTitle' => self::PAGE_TITLES[$page],
        ]);
    }
}
