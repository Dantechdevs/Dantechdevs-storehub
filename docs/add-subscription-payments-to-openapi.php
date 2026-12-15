<?php
// Run once from the backend folder:  php docs/add-subscription-payments-to-openapi.php
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
$paths = $spec['paths'] ?? [];

$prefix = '';
foreach (array_keys($paths) as $p) {
    if (str_starts_with($p, '/api/v1/')) { $prefix = '/api/v1'; break; }
}
$security = null;
foreach ($paths as $ops) {
    foreach ($ops as $op) {
        if (is_array($op) && isset($op['security'])) { $security = $op['security']; break 2; }
    }
}
$ok = fn ($d) => ['description' => $d];
$op = function (string $summary, array $responses, array $extra = [], bool $auth = true) use ($security) {
    $o = ['tags' => ['Subscription payments'], 'summary' => $summary, 'responses' => $responses] + $extra;
    if ($auth && $security) { $o['security'] = $security; }
    return $o;
};
$idParam = [['name' => 'id', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']]];

$new = [
    '/subscription/payments' => ['get' => $op('Subscription payment attempts (owner, manager)', ['200' => $ok('Page of payments'), '403' => $ok('Role not allowed')])],
    '/subscription/invoices/{id}/pay' => ['post' => $op('Pay an invoice with an M-Pesa prompt (owner). Works even when the account is overdue.',
        ['201' => $ok('Prompt sent; payment is pending'), '403' => $ok('Owner only'), '404' => $ok('Not your invoice'), '422' => $ok('Already paid, bad phone, pending payment, or not payable by M-Pesa')],
        ['parameters' => $idParam, 'requestBody' => ['required' => true, 'content' => ['application/json' => [
            'schema' => ['type' => 'object', 'required' => ['phone'], 'properties' => ['phone' => ['type' => 'string']]]]]]])],
    '/subscription/payments/{id}/verify' => ['post' => $op('Ask M-Pesa for the final result of a payment (owner)',
        ['200' => $ok('Payment with its current status'), '403' => $ok('Owner only'), '404' => $ok('Not found')], ['parameters' => $idParam])],
    '/webhooks/mpesa-subscription/{secret}' => ['post' => $op('Safaricom callback for subscription payments (secret in URL)',
        ['200' => $ok('Accepted'), '404' => $ok('Wrong secret')],
        ['parameters' => [['name' => 'secret', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'string']]]], false)],
];
foreach ($new as $path => $ops) { $paths[$prefix.$path] = $ops; }
$spec['paths'] = $paths;
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added ".count($new)." paths (prefix '".$prefix."').\n";
