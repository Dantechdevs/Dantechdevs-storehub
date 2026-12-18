<?php
namespace App\Services;

use App\Models\Product;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use ZipArchive;

/**
 * Attaches product photos from a zip. Each file is matched by its name to a product SKU
 * (then to a unique product name). Nothing is extracted to disk: every file is read in memory,
 * checked as a real image, resized and re-saved, which also strips anything hidden in the original.
 */
class ProductImageImportService
{
    public const MAX_FILES = 300;
    public const MAX_FILE_BYTES = 2 * 1024 * 1024;        // per image, uncompressed
    public const MAX_TOTAL_BYTES = 150 * 1024 * 1024;     // all images together, uncompressed
    public const MAX_PIXELS = 25_000_000;                 // guards against decompression bombs
    public const MAX_SIDE = 1000;                         // longest side after resizing
    private const EXT = ['png', 'jpg', 'jpeg', 'webp'];
    private const MIME = ['image/png', 'image/jpeg', 'image/webp'];

    /** @return array{committed: bool, attached: array, skipped: array, unmatched: array, rejected: array, summary: array} */
    public function run(UploadedFile $zipFile, bool $commit, bool $replaceExisting): array
    {
        $zip = new ZipArchive();
        abort_unless($zip->open($zipFile->getRealPath(), ZipArchive::RDONLY) === true, 422, 'That zip file could not be opened.');

        try {
            $report = $this->process($zip, $commit, $replaceExisting);
        } finally {
            $zip->close();
        }

        if ($commit) {
            Audit::log('product.images_imported', 'product', null, [
                'attached' => count($report['attached']), 'unmatched' => count($report['unmatched']), 'rejected' => count($report['rejected']),
            ]);
        }

        return $report;
    }

    private function process(ZipArchive $zip, bool $commit, bool $replaceExisting): array
    {
        $report = ['committed' => $commit, 'attached' => [], 'skipped' => [], 'unmatched' => [], 'rejected' => []];
        [$bySku, $byName] = $this->productIndex();
        $claimed = [];      // product ids already given a photo in this zip
        $seen = 0;
        $total = 0;

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stat = $zip->statIndex($i);
            $entry = $stat['name'];
            if ($this->isJunk($entry)) {
                continue;
            }
            $label = basename($entry);   // only the file name is ever used, so paths inside the zip cannot matter
            abort_if(++$seen > self::MAX_FILES, 422, 'Too many files. Please import at most '.self::MAX_FILES.' photos at a time.');

            $ext = strtolower(pathinfo($label, PATHINFO_EXTENSION));
            if (! in_array($ext, self::EXT, true)) {
                $report['rejected'][] = ['file' => $label, 'reason' => 'Not a PNG, JPG or WebP photo.'];
                continue;
            }
            if ($stat['size'] > self::MAX_FILE_BYTES) {
                $report['rejected'][] = ['file' => $label, 'reason' => 'Larger than 2 MB.'];
                continue;
            }
            $total += $stat['size'];
            abort_if($total > self::MAX_TOTAL_BYTES, 422, 'The photos in this zip are too large in total.');

            $product = $this->match(pathinfo($label, PATHINFO_FILENAME), $bySku, $byName, $ambiguous);
            if ($ambiguous) {
                $report['unmatched'][] = ['file' => $label, 'reason' => 'More than one product has this name. Use the SKU as the file name.'];
                continue;
            }
            if (! $product) {
                $report['unmatched'][] = ['file' => $label, 'reason' => 'No product with this SKU or name.'];
                continue;
            }
            $row = ['file' => $label, 'product_id' => $product->id, 'product' => $product->name, 'sku' => $product->sku];
            if (isset($claimed[$product->id])) {
                $report['skipped'][] = $row + ['reason' => 'Another file in this zip already matched this product.'];
                continue;
            }
            if ($product->image_url && ! $replaceExisting) {
                $report['skipped'][] = $row + ['reason' => 'Already has a photo. Tick "replace existing" to overwrite.'];
                continue;
            }

            $bytes = $this->read($zip, $i);
            $clean = $bytes === null ? null : $this->clean($bytes);
            if ($clean === null) {
                $report['rejected'][] = ['file' => $label, 'reason' => 'Not a valid photo.'];
                continue;
            }

            $claimed[$product->id] = true;
            if ($commit) {
                $this->attach($product, $clean);
            }
            $report['attached'][] = $row;
        }

        $report['summary'] = [
            'attached' => count($report['attached']), 'skipped' => count($report['skipped']),
            'unmatched' => count($report['unmatched']), 'rejected' => count($report['rejected']),
        ];

        return $report;
    }

    /** Photos named after their SKU. Product lookups are scoped to the shop by the Product model. */
    private function productIndex(): array
    {
        $bySku = [];
        $byName = [];
        foreach (Product::query()->get(['id', 'name', 'sku', 'image_url']) as $p) {
            if ($p->sku !== null && $p->sku !== '') {
                $bySku[$this->key($p->sku)] = $p;
            }
            $byName[$this->key($p->name)][] = $p;
        }

        return [$bySku, $byName];
    }

    private function match(string $stem, array $bySku, array $byName, &$ambiguous): ?Product
    {
        $ambiguous = false;
        $k = $this->key($stem);
        if (isset($bySku[$k])) {
            return $bySku[$k];
        }
        $named = $byName[$k] ?? [];
        if (count($named) > 1) {
            $ambiguous = true;

            return null;
        }

        return $named[0] ?? null;
    }

    private function key(string $s): string
    {
        return Str::lower(trim(preg_replace('/\s+/', ' ', str_replace(['_', '-'], ' ', $s))));
    }

    private function isJunk(string $entry): bool
    {
        return str_ends_with($entry, '/') || str_starts_with($entry, '__MACOSX/') || str_starts_with(basename($entry), '.');
    }

    /** Reads one entry, never more than the size limit, whatever the zip claims. */
    private function read(ZipArchive $zip, int $index): ?string
    {
        $stream = $zip->getStream($zip->getNameIndex($index));
        if (! $stream) {
            return null;
        }
        $data = stream_get_contents($stream, self::MAX_FILE_BYTES + 1);
        fclose($stream);

        return ($data === false || strlen($data) > self::MAX_FILE_BYTES) ? null : $data;
    }

    /** Verifies the bytes are a real image, resizes it and re-encodes it. Returns [bytes, extension] or null. */
    private function clean(string $bytes): ?array
    {
        $info = @getimagesizefromstring($bytes);
        if (! $info || ! in_array($info['mime'], self::MIME, true) || $info[0] * $info[1] > self::MAX_PIXELS) {
            return null;
        }
        $img = @imagecreatefromstring($bytes);
        if (! $img) {
            return null;
        }
        [$w, $h] = [imagesx($img), imagesy($img)];
        $scale = min(1, self::MAX_SIDE / max($w, $h));
        if ($scale < 1) {
            $img = imagescale($img, max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))) ?: $img;
        }
        imagealphablending($img, false);
        imagesavealpha($img, true);

        ob_start();
        if (function_exists('imagewebp')) {
            imagewebp($img, null, 82);
            $ext = 'webp';
        } else {
            imagepng($img);
            $ext = 'png';
        }
        $out = ob_get_clean();
        imagedestroy($img);

        return $out ? [$out, $ext] : null;
    }

    private function attach(Product $product, array $clean): void
    {
        [$bytes, $ext] = $clean;
        $path = 'products/'.Tenant::id().'/'.Str::uuid().'.'.$ext;
        abort_unless(Storage::disk('public')->put($path, $bytes), 500, 'A photo could not be saved.');

        if ($product->image_url) {
            Storage::disk('public')->delete('products/'.Tenant::id().'/'.basename(parse_url($product->image_url, PHP_URL_PATH)));
        }
        $product->forceFill(['image_url' => Storage::disk('public')->url($path)])->save();
    }
}
