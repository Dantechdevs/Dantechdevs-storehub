<?php
namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ApiContractTest extends TestCase
{
    public function test_every_route_is_documented(): void
    {
        $spec = json_decode(file_get_contents(base_path('docs/openapi.json')), true);
        $documented = [];
        foreach ($spec['paths'] as $path => $operations) {
            foreach (array_keys($operations) as $method) {
                $documented[] = strtoupper($method).' '.$path;
            }
        }

        $actual = [];
        foreach (Route::getRoutes() as $route) {
            if (str_starts_with($route->uri(), 'api/v1/') && ! str_contains($route->uri(), 'webhooks')) {
                $methods = array_diff($route->methods(), ['HEAD']);
                if (in_array('PUT', $methods)) {
                    $methods = array_diff($methods, ['PATCH']);
                }
                foreach ($methods as $method) {
                    $actual[] = $method.' '.substr($route->uri(), 6);
                }
            }
        }

        $this->assertEqualsCanonicalizing($actual, $documented);
    }

    public function test_only_listed_origins_are_allowed(): void
    {
        config(['cors.allowed_origins' => ['https://app.example.com', 'https://admin.example.com']]);

        $this->withHeaders(['Origin' => 'https://evil.example.com', 'Access-Control-Request-Method' => 'GET'])
            ->options('/api/v1/products')->assertHeaderMissing('Access-Control-Allow-Origin');
        $this->withHeaders(['Origin' => 'https://app.example.com', 'Access-Control-Request-Method' => 'GET'])
            ->options('/api/v1/products')->assertHeader('Access-Control-Allow-Origin', 'https://app.example.com');
    }
}
