<?php
// Run once from the backend folder:  php docs/add-logo-to-openapi.php
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);

$prefix = property_exists($spec->paths, '/api/v1/settings') ? '/api/v1' : '';
$security = $spec->paths->{$prefix.'/settings'}->put->security ?? null;
$op = ['tags' => ['Settings & Team'], 'summary' => 'Upload the business logo (owner, manager)',
    'requestBody' => ['required' => true, 'content' => ['multipart/form-data' => ['schema' => [
        'type' => 'object', 'required' => ['logo'], 'properties' => ['logo' => ['type' => 'string', 'format' => 'binary']]]]]],
    'responses' => ['200' => ['description' => 'Updated'], '403' => ['description' => 'Role not allowed'], '422' => ['description' => 'Validation error']]];
if ($security !== null) {
    $op['security'] = $security;
}

$spec->paths->{$prefix.'/settings/logo'} = ['post' => $op];
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added settings/logo.\n";
