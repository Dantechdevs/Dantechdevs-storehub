<?php
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);
$spec->paths->{'/auth/business-types'} = (object) ['get' => (object) ['summary' => 'Business types offered at sign-up',
    'responses' => (object) ['200' => (object) ['description' => 'Success']]]];
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
