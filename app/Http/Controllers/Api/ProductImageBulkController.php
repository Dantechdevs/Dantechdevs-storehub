<?php
namespace App\Http\Controllers\Api;

use App\Models\Product;
use App\Services\ProductImageImportService;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

/** Bulk photos: import a zip named by SKU (with a preview first), or export every photo as a zip. */
class ProductImageBulkController
{
    /** POST products/images/import: send commit=1 to save. Without it you only get the report. */
    public function import(Request $request, ProductImageImportService $service)
    {
        $this->authorizeStaff($request);
        $request->validate([
            'zip' => 'required|file|mimes:zip|max:51200',   // 50 MB
            'commit' => 'sometimes|boolean',
            'replace_existing' => 'sometimes|boolean',
        ]);

        return ['data' => $service->run(
            $request->file('zip'),
            $request->boolean('commit'),
            $request->boolean('replace_existing'),
        )];
    }

    /** GET products/images/export: every product photo, named after its SKU. Doubles as a backup. */
    public function export(Request $request): BinaryFileResponse
    {
        $this->authorizeStaff($request);
        $disk = Storage::disk('public');
        $tmp = tempnam(sys_get_temp_dir(), 'photos');
        $zip = new ZipArchive();
        abort_unless($zip->open($tmp, ZipArchive::OVERWRITE) === true, 500, 'The zip could not be created.');

        $used = [];
        $count = 0;
        foreach (Product::query()->whereNotNull('image_url')->cursor() as $p) {
            $file = 'products/'.Tenant::id().'/'.basename(parse_url($p->image_url, PHP_URL_PATH));
            if (! $disk->exists($file)) {
                continue;
            }
            $base = Str::slug($p->sku ?: 'product-'.$p->id) ?: 'product-'.$p->id;
            $name = $base;
            for ($n = 2; isset($used[strtolower($name)]); $n++) {
                $name = $base.'-'.$n;   // two products can share a SKU slug, never two files a name
            }
            $used[strtolower($name)] = true;
            $zip->addFromString($name.'.'.pathinfo($file, PATHINFO_EXTENSION), $disk->get($file));
            $count++;
        }
        abort_if($count === 0, 404, 'No product photos to export yet.');
        $zip->close();
        Audit::log('product.images_exported', 'product', null, ['count' => $count]);

        return response()->download($tmp, 'product-photos.zip', ['Content-Type' => 'application/zip'])->deleteFileAfterSend(true);
    }

    private function authorizeStaff(Request $request): void
    {
        abort_unless(in_array($request->attributes->get('role'), ['owner', 'manager', 'inventory']), 403);
    }
}
