<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Controllers\Api\AdminProductController;
use Illuminate\Http\Request;
use Tests\TestCase;

class AdminProductValidationTest extends TestCase
{
    public function test_product_creation_requires_core_product_fields(): void
    {
        $response = app(AdminProductController::class)->store(
            Request::create('/api/admin/products', 'POST', [])
        );

        self::assertSame(400, $response->getStatusCode());
        self::assertStringContainsString('name', $response->getContent());
    }

    public function test_product_update_accepts_a_partial_payload(): void
    {
        $response = app(AdminProductController::class)->update(
            Request::create('/api/admin/products/product-id', 'PATCH', ['name' => 'New name']),
            'product-id'
        );

        self::assertSame(401, $response->getStatusCode());
    }

    public function test_product_update_rejects_an_empty_payload(): void
    {
        $response = app(AdminProductController::class)->update(
            Request::create('/api/admin/products/product-id', 'PATCH', []),
            'product-id'
        );

        self::assertSame(400, $response->getStatusCode());
        self::assertStringContainsString('setidaknya satu perubahan', $response->getContent());
    }
}
