<?php
// Adds the Super Admin platform routes to docs/openapi.json.
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);
foreach ([
    '/superadmin/industries' => ['get', 'Industry types'],
    '/superadmin/users' => ['get', 'Platform users'],
    '/superadmin/transactions' => ['get', 'Customer M-Pesa payments'],
    '/superadmin/settings' => ['get', 'Platform settings'],
] as $path => [$method, $summary]) {
    $spec->paths->{$path} = (object) [$method => (object) ['summary' => $summary.' (Super Admin only)',
        'responses' => (object) ['200' => (object) ['description' => 'Success'], '403' => (object) ['description' => 'Super Admin access only']]]];
}
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
