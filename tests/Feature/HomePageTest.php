<?php
namespace Tests\Feature;

use Tests\TestCase;

class HomePageTest extends TestCase
{
    public function test_home_page_and_api_contract_are_served(): void
    {
        $this->get('/')->assertOk()->assertSee('StoreHub API')
            ->assertSee('/salon/services')->assertSee('No login');
        $this->get('/openapi.json')->assertOk();
    }
}
