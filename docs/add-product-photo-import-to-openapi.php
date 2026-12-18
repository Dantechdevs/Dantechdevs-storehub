<?php
// Run once from the backend folder:  php docs/add-product-photo-import-to-openapi.php
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), false, 512, JSON_THROW_ON_ERROR);

$prefix = property_exists($spec->paths, '/api/v1/settings') ? '/api/v1' : '';
$security = $spec->paths->{$prefix.'/settings'}->put->security ?? null;
$tag = ['Products'];

$import = ['tags' => $tag, 'summary' => 'Import product photos from a zip named by SKU (owner, manager, inventory). Send commit=1 to save; without it you get a preview report only',
    'requestBody' => ['required' => true, 'content' => ['multipart/form-data' => ['schema' => [
        'type' => 'object', 'required' => ['zip'], 'properties' => [
            'zip' => ['type' => 'string', 'format' => 'binary', 'description' => 'PNG, JPG or WebP files, 2 MB each, up to 300 files. File name = product SKU (or a unique product name)'],
            'commit' => ['type' => 'boolean', 'description' => 'false or missing: preview only, nothing is saved'],
            'replace_existing' => ['type' => 'boolean', 'description' => 'Overwrite photos that already exist'],
        ]]]]],
    'responses' => ['200' => ['description' => 'Report: committed, attached, skipped, unmatched, rejected, summary'], '403' => ['description' => 'Role not allowed'], '422' => ['description' => 'Validation error']]];
$export = ['tags' => $tag, 'summary' => 'Download every product photo as a zip named by SKU (owner, manager, inventory)',
    'responses' => ['200' => ['description' => 'application/zip'], '403' => ['description' => 'Role not allowed'], '404' => ['description' => 'No photos yet']]];
if ($security !== null) {
    $import['security'] = $security;
    $export['security'] = $security;
}

$spec->paths->{$prefix.'/products/images/import'} = ['post' => $import];
$spec->paths->{$prefix.'/products/images/export'} = ['get' => $export];
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added products/images import and export.\n";
