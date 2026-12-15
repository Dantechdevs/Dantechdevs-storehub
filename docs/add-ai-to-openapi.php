<?php
// Run once from the backend folder:  php docs/add-ai-to-openapi.php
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
$op = function (string $summary, array $responses, array $extra = []) use ($security) {
    $o = ['tags' => ['AI'], 'summary' => $summary, 'responses' => $responses] + $extra;
    if ($security) { $o['security'] = $security; }
    return $o;
};
$body = fn ($props, $required = []) => ['requestBody' => ['required' => true, 'content' => ['application/json' => [
    'schema' => ['type' => 'object', 'required' => $required, 'properties' => $props]]]]];
$str = ['type' => 'string'];
$errs = ['403' => $ok('Role not allowed'), '422' => $ok('Validation error'), '429' => $ok('Monthly AI allowance used'),
    '502' => $ok('AI provider unavailable'), '503' => $ok('AI not configured')];

$new = [
    '/ai/chat' => ['post' => $op('Ask the business assistant (owner, manager)', ['200' => $ok('Reply and usage')] + $errs,
        $body(['message' => $str, 'history' => ['type' => 'array', 'items' => ['type' => 'object',
            'properties' => ['role' => ['type' => 'string', 'enum' => ['user', 'assistant']], 'content' => $str]]]], ['message']))],
    '/ai/product-description' => ['post' => $op('Write a product description (owner, manager)', ['200' => $ok('Reply and usage')] + $errs,
        $body(['name' => $str, 'details' => $str, 'tone' => ['type' => 'string', 'enum' => ['friendly', 'professional', 'playful']]], ['name']))],
    '/ai/marketing-copy' => ['post' => $op('Write marketing copy (owner, manager)', ['200' => $ok('Reply and usage')] + $errs,
        $body(['goal' => $str, 'channel' => ['type' => 'string', 'enum' => ['sms', 'whatsapp', 'social', 'email']], 'product_id' => ['type' => 'integer']], ['goal', 'channel']))],
    '/ai/usage' => ['get' => $op('AI allowance used this month (owner, manager)', ['200' => $ok('used, limit, remaining, resets_at, tokens_this_month'), '403' => $ok('Role not allowed')])],
];
foreach ($new as $path => $ops) { $paths[$prefix.$path] = $ops; }
$spec['paths'] = $paths;
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added ".count($new)." AI paths (prefix '".$prefix."').\n";
