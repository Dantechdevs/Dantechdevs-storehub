<?php
// Run once from the backend folder:  php docs/add-audit-to-openapi.php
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
    $o = ['tags' => ['Audit'], 'summary' => $summary, 'responses' => $responses] + $extra;
    if ($security) { $o['security'] = $security; }
    return $o;
};
$q = fn ($n, $t) => ['name' => $n, 'in' => 'query', 'required' => false, 'schema' => ['type' => $t]];

$new = [
    '/audit-log' => ['get' => $op('This business\'s activity trail, newest first (owner only)', ['200' => $ok('Page of entries'), '403' => $ok('Role not allowed')])],
    '/superadmin/audit-logs' => ['get' => $op('Platform audit trail, newest first (Super Admin only)',
        ['200' => $ok('Page of entries'), '403' => $ok('Super Admin access only')],
        ['parameters' => [$q('business_id', 'integer'), $q('action', 'string')]])],
];
foreach ($new as $path => $ops) { $paths[$prefix.$path] = $ops; }
$spec['paths'] = $paths;
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added ".count($new)." audit paths (prefix '".$prefix."').\n";
