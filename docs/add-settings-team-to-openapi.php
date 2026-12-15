<?php
// Run once from the backend folder:  php docs/add-settings-team-to-openapi.php
// Adds Settings and Team to docs/openapi.json, matching the path style already used there.
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
$paths = $spec['paths'] ?? [];

$prefix = '';
foreach (array_keys($paths) as $p) {
    if (str_starts_with($p, '/api/v1/')) { $prefix = '/api/v1'; break; }
}

// Reuse the security setting of an existing operation, if there is one.
$security = null;
foreach ($paths as $ops) {
    foreach ($ops as $op) {
        if (is_array($op) && isset($op['security'])) { $security = $op['security']; break 2; }
    }
}

$idParam = [['name' => 'id', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']]];
$ok = fn ($d) => ['description' => $d];
$op = function (string $summary, array $responses, array $extra = []) use ($security) {
    $o = ['tags' => ['Settings & Team'], 'summary' => $summary, 'responses' => $responses] + $extra;
    if ($security) { $o['security'] = $security; }
    return $o;
};
$body = fn ($props, $required = []) => ['requestBody' => ['required' => true, 'content' => ['application/json' => [
    'schema' => ['type' => 'object', 'required' => $required, 'properties' => $props]]]]];
$str = ['type' => 'string'];
$role = ['type' => 'string', 'enum' => ['manager', 'sales_attendant', 'inventory_officer']];

$new = [
    '/settings' => [
        'get' => $op('Get business settings (owner, manager)', ['200' => $ok('Settings'), '403' => $ok('Role not allowed')]),
        'put' => $op('Update business settings (owner, manager)', ['200' => $ok('Updated'), '403' => $ok('Role not allowed'), '422' => $ok('Validation error')],
            $body(['name' => $str, 'phone' => $str, 'email' => $str, 'address' => $str, 'timezone' => $str, 'description' => $str, 'logo_url' => $str])),
    ],
    '/team' => [
        'get' => $op('List team members (owner, manager)', ['200' => $ok('Members'), '403' => $ok('Role not allowed')]),
        'post' => $op('Add a team member (owner, manager)', ['201' => $ok('Added'), '403' => $ok('Role not allowed'), '422' => $ok('Validation error')],
            $body(['name' => $str, 'email' => $str, 'role' => $role, 'password' => $str], ['name', 'email', 'role', 'password'])),
    ],
    '/team/{id}' => [
        'patch' => $op('Change a member role (owner, manager)', ['200' => $ok('Updated'), '403' => $ok('Role not allowed'), '404' => $ok('Not on this team')],
            $body(['role' => $role], ['role']) + ['parameters' => $idParam]),
        'delete' => $op('Remove a member from the business (owner, manager)', ['204' => $ok('Removed'), '403' => $ok('Role not allowed'), '404' => $ok('Not on this team'), '422' => $ok('Cannot remove yourself')],
            ['parameters' => $idParam]),
    ],
];

foreach ($new as $path => $ops) { $paths[$prefix.$path] = $ops; }
$spec['paths'] = $paths;
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added ".count($new)." paths (prefix '".$prefix."').\n";
