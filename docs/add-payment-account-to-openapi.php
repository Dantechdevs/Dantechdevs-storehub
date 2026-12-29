<?php
// Adds the merchant payment account routes to docs/openapi.json.
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);
$op = fn (string $summary, string $code = '200') => (object) ['summary' => $summary,
    'responses' => (object) [$code => (object) ['description' => 'Success']]];
$spec->paths->{'/payment-account'} = (object) [
    'get' => $op('Show the shop M-Pesa account (never returns secrets)'),
    'put' => $op('Save paybill or till details as pending'),
    'delete' => $op('Turn off M-Pesa for the shop'),
];
$spec->paths->{'/payment-account/test'} = (object) ['post' => $op('Send a KES 1 test prompt', '202')];
$spec->paths->{'/payment-account/verify'} = (object) ['post' => $op('Check the test payment and activate the account')];
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
