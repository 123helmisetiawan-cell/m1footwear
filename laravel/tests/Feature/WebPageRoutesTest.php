<?php

declare(strict_types=1);

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WebPageRoutesTest extends TestCase
{
    public function test_existing_static_page_is_served_through_inertia(): void
    {
        $this->get('/faq')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('LegacyPage')
                ->where('legacyPage', 'faq/page')
                ->where('pageTitle', 'Pertanyaan Umum'));
    }

    public function test_order_detail_route_keeps_its_existing_url_and_page(): void
    {
        $this->get('/pesanan/M1-20261230-ABC123')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('LegacyPage')
                ->where('legacyPage', 'pesanan/[orderNumber]/page'));
    }

    public function test_unknown_admin_section_returns_not_found(): void
    {
        $this->get('/admin/not-a-section')->assertNotFound();
    }
}
