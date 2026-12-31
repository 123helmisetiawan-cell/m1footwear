<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Color;
use App\Models\Product;
use App\Models\Size;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminCatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $categories = Category::query()->orderBy('displayOrder')->orderBy('name')->get();
        $colors = Color::query()->orderBy('sortOrder')->orderBy('name')->get();
        $sizes = Size::query()->orderBy('sortOrder')->orderBy('euSize')->get();
        $perPage = min(max((int) $request->input('perPage', 25), 1), 100);
        $products = Product::query()
            ->with([
                'category',
                'variants.color',
                'variants.size',
                'variants.inventory',
                'variants.inventoryMovements' => static fn ($query) => $query
                    ->orderByDesc('createdAt')
                    ->limit(5),
                'images',
                'models3D' => static fn ($query) => $query->where('isActive', true),
            ])
            ->orderByDesc('updatedAt')
            ->paginate($perPage);

        return response()->json(compact('categories', 'colors', 'sizes', 'products'))
            ->header('Cache-Control', 'no-store');
    }
}
