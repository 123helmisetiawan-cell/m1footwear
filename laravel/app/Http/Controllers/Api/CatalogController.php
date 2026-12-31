<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function searchSuggest(Request $request, CatalogService $catalog): JsonResponse
    {
        $query = mb_substr(trim((string) $request->query('q', '')), 0, 80);
        if (mb_strlen($query) < 2) {
            return response()->json(['items' => [], 'query' => $query])
                ->header('Cache-Control', 'no-store');
        }

        $result = $catalog->searchSuggest($query, 6);

        return response()->json([
            'query' => $query,
            'dataSource' => $result['dataSource'],
            'items' => $result['items'],
        ])->header('Cache-Control', 'no-store');
    }
}
