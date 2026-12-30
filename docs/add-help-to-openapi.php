<?php
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);
foreach (['/announcements' => ['get'], '/support' => ['get', 'post'], '/superadmin/modules' => ['get'],
    '/superadmin/modules/{key}' => ['put'], '/superadmin/announcements' => ['get', 'post'],
    '/superadmin/announcements/{id}' => ['delete'], '/superadmin/tickets' => ['get'], '/superadmin/tickets/{id}' => ['put']] as $path => $methods) {
    $spec->paths->{$path} = (object) array_fill_keys($methods, (object) ['summary' => 'Help and modules',
        'responses' => (object) ['200' => (object) ['description' => 'Success']]]);
}
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
