<?php
// Run once from the backend folder:  php docs/add-coupons-to-openapi.php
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

$idParam = [['name' => 'id', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']]];
$ok = fn ($d) => ['description' => $d];
$op = function (string $summary, array $responses, array $extra = []) use ($security) {
    $o = ['tags' => ['Marketing'], 'summary' => $summary, 'responses' => $responses] + $extra;
    if ($security) { $o['security'] = $security; }
    return $o;
};
$body = fn ($props, $required = []) => ['requestBody' => ['required' => true, 'content' => ['application/json' => [
    'schema' => ['type' => 'object', 'required' => $required, 'properties' => $props]]]]];
$str = ['type' => 'string']; $num = ['type' => 'number']; $int = ['type' => 'integer'];
$coupon = ['code' => $str, 'type' => ['type' => 'string', 'enum' => ['percent', 'fixed']], 'value' => $num,
    'min_order' => $num, 'max_uses' => $int, 'starts_at' => $str, 'expires_at' => $str, 'active' => ['type' => 'boolean']];

$new = [
    '/coupons' => [
        'get' => $op('List coupons (owner, manager)', ['200' => $ok('Page of coupons'), '403' => $ok('Role not allowed')]),
        'post' => $op('Create a coupon (owner, manager)', ['201' => $ok('Created'), '422' => $ok('Validation error')], $body($coupon, ['code', 'type', 'value'])),
    ],
    '/coupons/check' => [
        'post' => $op('Preview a coupon against a subtotal without using it', ['200' => $ok('Discount and new total'), '422' => $ok('Coupon not valid')],
            $body(['code' => $str, 'subtotal' => $num], ['code', 'subtotal'])),
    ],
    '/coupons/{id}' => [
        'patch' => $op('Update a coupon (owner, manager)', ['200' => $ok('Updated'), '404' => $ok('Not found'), '422' => $ok('Validation error')], $body($coupon) + ['parameters' => $idParam]),
        'delete' => $op('Delete an unused coupon (owner, manager)', ['204' => $ok('Deleted'), '409' => $ok('Coupon has been used')], ['parameters' => $idParam]),
    ],
];
foreach ($new as $path => $ops) { $paths[$prefix.$path] = $ops; }

// Orders accept an optional coupon_code.
$ref = &$paths[$prefix.'/orders']['post']['requestBody']['content']['application/json']['schema']['properties'];
if (isset($ref) && is_array($ref)) { $ref['coupon_code'] = $str; }
unset($ref);
if (isset($paths[$prefix.'/orders']['post']) && ! isset($paths[$prefix.'/orders']['post']['responses'])) { /* untouched */ }

$spec['paths'] = $paths;
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added ".count($new)." coupon paths (prefix '".$prefix."').\n";
