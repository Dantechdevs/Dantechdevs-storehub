<?php
return [
    'paths' => ['api/*'],
    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    // Exact origins only, comma-separated, with no trailing slash.
    'allowed_origins' => array_filter(array_map('trim', explode(',',
        env('FRONTEND_URLS', 'http://localhost:8080,http://localhost:5173')))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type', 'X-Business-ID', 'Idempotency-Key', 'X-Cart-Token', 'ngrok-skip-browser-warning'],
    'exposed_headers' => [],
    'max_age' => 600,
    'supports_credentials' => false,
];
