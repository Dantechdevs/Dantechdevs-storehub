<?php
// Adds the Super Admin platform routes to docs/openapi.json.
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);
foreach ([
    '/superadmin/insights' => ['get', 'Platform subscription figures'],
    '/superadmin/businesses/{business}' => ['get', 'One business profile'],
    '/superadmin/payments' => ['get', 'Subscription payments, newest first'],
    '/superadmin/plans' => ['get', 'Subscription plans'],
    '/superadmin/plans/{plan}' => ['put', 'Change a plan name or price'],
] as $path => [$method, $summary]) {
    $spec->paths->{$path} = (object) [$method => (object) ['summary' => $summary.' (Super Admin only)',
        'responses' => (object) ['200' => (object) ['description' => 'Success'], '403' => (object) ['description' => 'Super Admin access only']]]];
}
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
